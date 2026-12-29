"""Everything only the Super Admin may do. AdminView is the gate for each endpoint."""

import uuid
from datetime import timedelta

from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Prefetch, ProtectedError, Q, Subquery
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework.exceptions import APIException, ErrorDetail, ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsSuperAdmin
from apps.accounts.models import User
from apps.accounts.phone import normalize_phone
from apps.analytics.reports import income
from apps.appointments.models import Appointment
from apps.billing.models import AdCampaign, BusinessSubscription
from apps.billing.placements import with_plan
from apps.businesses.changes import apply_change, assign_owner, find_owner
from apps.businesses.models import (
    Business,
    BusinessChangeRequest,
    BusinessOwner,
    ModerationFlag,
)
from apps.businesses.owner_serializers import AdminBusinessSerializer
from apps.businesses.publishing import make_public, missing_steps
from apps.businesses.text import normalize
from apps.categories.models import BusinessCategory
from apps.locations.models import City, District
from apps.notifications.service import notify, notify_managers
from apps.public import PublicView
from apps.reviews.models import BusinessReview, Report

from .audit import record
from .models import AdminAuditLog, PlatformSetting, setting
from .serializers import (
    AdminChangeRequest,
    AuditSerializer,
    BusinessFilters,
    BusinessRow,
    CategoryAdmin,
    CityAdmin,
    Decision,
    DistrictAdmin,
    HomepageSerializer,
    OwnerAssignment,
    OwnerSerializer,
    PlatformSerializer,
    StatusAction,
)

Status = Business.Status
Change = BusinessChangeRequest


class AdminView:
    permission_classes = [IsSuperAdmin]


class Conflict(APIException):
    status_code = 409
    default_code = "conflict"


def valid(serializer_class, data, *args, **kwargs):
    serializer = serializer_class(*args, data=data, **kwargs)
    serializer.is_valid(raise_exception=True)
    return serializer


def open_flags():
    return ModerationFlag.objects.filter(business=OuterRef("pk"), resolved_at=None)


class Overview(AdminView, APIView):
    def get(self, request):
        month = timezone.now() - timedelta(days=30)
        # Fictional development records are never counted.
        real = Business.objects.filter(is_sample=False).exclude(publication_status=Status.DELETED)
        businesses = real.aggregate(
            total=Count("pk"),
            **{s.lower(): Count("pk", filter=Q(publication_status=s))
               for s in (Status.DRAFT, Status.PUBLISHED, Status.UNPUBLISHED, Status.SUSPENDED)},
            phone_verified=Count("pk", filter=Q(is_phone_verified=True)),
            identity_verified=Count("pk", filter=Q(is_identity_verified=True)),
            new=Count("pk", filter=Q(created_at__gte=month)),
        )
        users = User.objects.aggregate(
            customers=Count("pk", filter=Q(role=User.Role.CUSTOMER)),
            owners=Count("pk", filter=Q(role=User.Role.BUSINESS_OWNER)),
            new_customers=Count("pk", filter=Q(role=User.Role.CUSTOMER, created_at__gte=month)),
            new_owners=Count("pk", filter=Q(role=User.Role.BUSINESS_OWNER, created_at__gte=month)),
        )
        bookings = Appointment.objects.filter(business__is_sample=False).aggregate(
            total=Count("pk"), new=Count("pk", filter=Q(created_at__gte=month)),
        )
        return Response({
            "businesses": businesses, "users": users,
            "withheld": real.filter(Exists(open_flags())).count(),
            "change_requests": Change.objects.filter(status=Change.Status.PENDING).count(),
            "campaigns": AdCampaign.objects.filter(status=AdCampaign.Status.PENDING).count(),
            "reviews": BusinessReview.objects.filter(status="PENDING").count(),
            "reports": Report.objects.filter(status="OPEN").count(),
            "bookings": bookings, "income": income(month),
        })


class Businesses(AdminView, ListAPIView):
    serializer_class = BusinessRow

    def get_queryset(self):
        params = valid(BusinessFilters, self.request.query_params).validated_data
        primary = BusinessOwner.objects.filter(
            business=OuterRef("pk"), is_active=True, ownership_role=BusinessOwner.Role.PRIMARY
        )
        found = with_plan(Business.objects.select_related("category", "location__district")).annotate(
            owner_name=Subquery(primary.values("user__full_name")[:1]),
            is_withheld=Exists(open_flags()),
        ).order_by("-created_at", "-pk")
        if status := params.get("status"):
            found = found.filter(publication_status=status)
        else:
            found = found.exclude(publication_status=Status.DELETED)
        if params.get("category"):
            found = found.filter(
                Q(category__slug=params["category"]) | Q(category__parent__slug=params["category"])
            )
        if params.get("district"):
            found = found.filter(location__district__slug=params["district"])
        if verified := params.get("verified"):
            found = found.filter(
                is_phone_verified=False, is_identity_verified=False, is_ownership_verified=False
            ) if verified == "none" else found.filter(**{f"is_{verified}_verified": True})
        if params.get("plan"):
            found = found.filter(plan_code=params["plan"])
        if params.get("withheld"):
            found = found.filter(is_withheld=True)
        if q := params.get("q", "").strip():
            owned = BusinessOwner.objects.filter(business=OuterRef("pk"), is_active=True)
            phone = normalize_phone(q)
            match = Q(name__icontains=q) | Q(search_text__contains=normalize(q)) | Exists(
                owned.filter(user__full_name__icontains=q)
            )
            if phone:
                match |= Q(phone=phone) | Exists(owned.filter(user__phone_number=phone))
            found = found.filter(match)
        return found

    @transaction.atomic
    def post(self, request):
        """A draft without an owner. The other steps are the same as for owners."""
        data = valid(AdminBusinessSerializer, request.data, context={"request": request}).validated_data
        business = Business.objects.create(
            name=data["name"], category=data["category"], description=data.get("description", ""),
            slug=f"draft-{uuid.uuid4().hex}",
        )
        record(request.user, "business.created", business)
        return Response(
            AdminBusinessSerializer(business, context={"request": request}).data, status=201
        )


class BusinessStatus(AdminView, APIView):
    ALLOWED = {
        "publish": (Status.DRAFT, Status.UNPUBLISHED),
        "unpublish": (Status.PUBLISHED,),
        "suspend": (Status.DRAFT, Status.PUBLISHED, Status.UNPUBLISHED),
        "restore": (Status.SUSPENDED, Status.DELETED),
        "delete": (Status.DRAFT, Status.PUBLISHED, Status.UNPUBLISHED, Status.SUSPENDED),
    }

    @transaction.atomic
    def post(self, request, pk):
        data = valid(StatusAction, request.data).validated_data
        action, note = data["action"], data["note"]
        business = get_object_or_404(Business.objects.select_for_update(of=("self",)), pk=pk)
        old = business.publication_status
        if old not in self.ALLOWED[action]:
            raise Conflict("Not possible in this status.", code="wrong_status")
        if action in ("unpublish", "suspend") and not note:
            raise ValidationError({"note": "The owner needs a reason."}, code="required")

        if action == "publish":
            if missing := missing_steps(business):
                raise ValidationError({
                    item["step"]: ErrorDetail("Missing.", item["code"]) for item in missing
                })
            # Publishing is the decision that the flags were harmless.
            business.flags.filter(resolved_at=None).update(resolved_at=timezone.now())
            make_public(business)
        else:
            business.status_note = "" if action == "restore" else note
            business.publication_status = {
                "unpublish": Status.UNPUBLISHED, "suspend": Status.SUSPENDED,
                "delete": Status.DELETED,
                # Never straight back to public: someone should look first.
                "restore": Status.UNPUBLISHED if business.published_at else Status.DRAFT,
            }[action]
            business.deleted_at = timezone.now() if action == "delete" else None
            business.save()
        if message := {"publish": "BUSINESS_PUBLISHED", "unpublish": "BUSINESS_HIDDEN",
                       "suspend": "BUSINESS_SUSPENDED"}.get(action):
            notify_managers(business, message, note=note)
        record(request.user, f"business.{action}", business, {
            "publication_status": {"old": old, "new": business.publication_status}
        }, note)
        return Response({"publication_status": business.publication_status})


class BusinessOwners(AdminView, APIView):
    @transaction.atomic
    def post(self, request, pk):
        business = get_object_or_404(Business.objects.select_for_update(of=("self",)), pk=pk)
        data = valid(OwnerAssignment, request.data).validated_data
        user = find_owner(data["phone"])
        assign_owner(business, user, data["role"])
        record(request.user, "business.owner_assigned", business, {
            "owner": {"old": None, "new": f"{user.full_name}, {user.phone_number}"},
            "role": {"old": None, "new": data["role"]},
        })
        return Response(status=204)


class BusinessOwnerLink(AdminView, APIView):
    @transaction.atomic
    def delete(self, request, pk, user_pk):
        link = get_object_or_404(
            BusinessOwner.objects.select_related("business", "user"),
            business=pk, user=user_pk, is_active=True,
        )
        link.is_active = False
        link.save(update_fields=["is_active"])
        link.business.refresh_phone_verified()
        record(request.user, "business.owner_revoked", link.business, {
            "owner": {"old": f"{link.user.full_name}, {link.user.phone_number}", "new": None}
        })
        return Response(status=204)


class Owners(AdminView, ListAPIView):
    """Owner accounts, or with `role=customer` the customers."""

    serializer_class = OwnerSerializer

    def get_queryset(self):
        customers = self.request.query_params.get("role") == "customer"
        role = User.Role.CUSTOMER if customers else User.Role.BUSINESS_OWNER
        found = User.objects.filter(role=role).prefetch_related(
            Prefetch("businesses", BusinessOwner.objects.select_related("business"))
        ).order_by("-created_at", "-pk")
        params = self.request.query_params
        if q := params.get("q", "").strip()[:100]:
            digits = normalize_phone(q)
            found = found.filter(Q(full_name__icontains=q) | Q(phone_number=digits or q))
        if params.get("status") in ("active", "suspended"):
            found = found.filter(is_active=params["status"] == "active")
        return found


class OwnerStatus(AdminView, APIView):
    """A suspended person is signed out everywhere. An owner's listings stay as they are."""

    @transaction.atomic
    def post(self, request, pk):
        user = get_object_or_404(User.objects.exclude(role=User.Role.SUPER_ADMIN), pk=pk)
        data = valid(StatusAction, request.data).validated_data
        if data["action"] not in ("suspend", "restore"):
            raise ValidationError({"action": "Suspend or restore."}, code="invalid")
        if data["action"] == "suspend" and not data["note"]:
            raise ValidationError({"note": "Write a reason."}, code="required")
        user.is_active = data["action"] == "restore"
        user.save(update_fields=["is_active", "updated_at"])
        kind = "owner" if user.role == User.Role.BUSINESS_OWNER else "customer"
        record(request.user, f"{kind}.{data['action']}", user, note=data["note"])
        return Response(status=204)


class ManagedItems(AdminView, APIView):
    """List and create for categories and districts."""

    serializer_class = None
    kind = ""

    def items(self):
        raise NotImplementedError

    def context(self) -> dict:
        return {}

    def get(self, request):
        return Response(self.serializer_class(self.items(), many=True).data)

    @transaction.atomic
    def post(self, request):
        item = valid(self.serializer_class, request.data, context=self.context()).save()
        record(request.user, f"{self.kind}.created", item)
        return Response(self.serializer_class(self.items().get(pk=item.pk)).data, status=201)


class ManagedItem(AdminView, APIView):
    """Edit and delete. Deleting is refused while businesses use the item."""

    serializer_class = None
    kind = ""

    def items(self):
        raise NotImplementedError

    def context(self) -> dict:
        return {}

    def businesses(self, item):
        raise NotImplementedError

    @transaction.atomic
    def patch(self, request, pk):
        item = get_object_or_404(self.items(), pk=pk)
        old = self.serializer_class(item, context=self.context()).data
        valid(self.serializer_class, request.data, item, partial=True).save()
        new = self.serializer_class(self.items().get(pk=pk), context=self.context()).data
        changes = {k: {"old": old[k], "new": new[k]} for k in new if old[k] != new[k]}
        record(request.user, f"{self.kind}.edited", item, changes)
        # Search matches these names too.
        for business in self.businesses(item).filter(location__isnull=False):
            business.refresh_search_text()
        return Response(new)

    @transaction.atomic
    def delete(self, request, pk):
        item = get_object_or_404(self.items(), pk=pk)
        record(request.user, f"{self.kind}.deleted", item)
        try:
            with transaction.atomic():
                item.delete()
        except ProtectedError as error:
            transaction.set_rollback(True)
            raise Conflict("Still in use.", code="in_use") from error
        return Response(status=204)


def categories():
    return BusinessCategory.objects.annotate(business_count=Count("businesses"))


def districts():
    return District.objects.annotate(business_count=Count("business_locations"))


class Categories(ManagedItems):
    serializer_class = CategoryAdmin
    kind = "category"

    def items(self):
        return categories()


class Category(ManagedItem):
    serializer_class = CategoryAdmin
    kind = "category"

    def items(self):
        return categories()

    def businesses(self, item):
        return Business.objects.filter(Q(category=item) | Q(category__parent=item))


class Cities(AdminView, APIView):
    def get(self, request):
        return Response(CityAdmin(City.objects.all(), many=True, context={"districts": districts()}).data)


class CityItem(ManagedItem):
    """Renames a city. New cities need code changes too: the site measures from Tashkent."""

    http_method_names = ["patch"]
    serializer_class = CityAdmin
    kind = "city"

    def items(self):
        return City.objects.all()

    def context(self):
        return {"districts": districts()}

    def businesses(self, item):
        return Business.objects.none()


class CityDistricts(ManagedItems):
    serializer_class = DistrictAdmin
    kind = "district"

    def items(self):
        return districts().filter(city=self.kwargs["city_pk"])

    def context(self):
        return {"city": get_object_or_404(City, pk=self.kwargs["city_pk"])}

    def get(self, request, city_pk):
        return super().get(request)

    def post(self, request, city_pk):
        return super().post(request)


class DistrictItem(ManagedItem):
    serializer_class = DistrictAdmin
    kind = "district"

    def items(self):
        return districts()

    def businesses(self, item):
        return Business.objects.filter(location__district=item)


class ChangeRequests(AdminView, ListAPIView):
    serializer_class = AdminChangeRequest

    def get_queryset(self):
        # Plans with priority support are answered first.
        found = Change.objects.select_related("business", "requested_by").annotate(is_priority=Exists(
            BusinessSubscription.objects.running().filter(
                business=OuterRef("business"), plan__priority_support=True
            )
        ))
        status = self.request.query_params.get("status")
        if status not in Change.Status.values:
            return found
        found = found.filter(status=status)
        return found.order_by("-is_priority", "created_at") if status in Change.OPEN else found


class ChangeDecision(AdminView, APIView):
    @transaction.atomic
    def post(self, request, pk):
        data = valid(Decision, request.data).validated_data
        change = get_object_or_404(
            Change.objects.select_for_update(of=("self",)).select_related("business"), pk=pk
        )
        if change.status not in Change.OPEN:
            raise Conflict("Already decided.", code="already_decided")
        decision = data["decision"]
        if decision == "approve":
            if change.business.publication_status == Status.DELETED:
                raise Conflict("The business is deleted.", code="wrong_status")
            apply_change(change)
        change.status = {
            "approve": Change.Status.APPROVED, "reject": Change.Status.REJECTED,
            "ask": Change.Status.INFO_REQUESTED,
        }[decision]
        change.review_note = data["note"]
        change.reviewed_by = request.user
        change.reviewed_at = timezone.now()
        change.save()
        notify([change.requested_by], {
            "approve": "CHANGE_APPROVED", "reject": "CHANGE_REJECTED", "ask": "CHANGE_QUESTION",
        }[decision], business=change.business.name, note=data["note"])
        record(request.user, f"change_request.{decision}", change.business, {
            change.field_name: {"old": change.old_value, "new": change.new_value}
        }, data["note"])
        return Response(AdminChangeRequest(change).data)


class AuditLog(AdminView, ListAPIView):
    serializer_class = AuditSerializer

    def get_queryset(self):
        found = AdminAuditLog.objects.select_related("actor")
        params = self.request.query_params
        for name in ("target_type", "target_id"):
            if params.get(name):
                found = found.filter(**{name: params[name]})
        if q := params.get("q", "").strip()[:100]:
            found = found.filter(target_label__icontains=q)
        return found


class Setting(AdminView, APIView):
    SERIALIZERS = {"platform": PlatformSerializer, "homepage": HomepageSerializer}

    def get(self, request, key):
        value = setting(key)
        if key == "homepage":
            value["featured_names"] = dict(
                Business.objects.filter(pk__in=value["featured"]).values_list("pk", "name")
            )
        return Response(value)

    @transaction.atomic
    def patch(self, request, key):
        data = valid(self.SERIALIZERS[key], request.data).validated_data
        old = setting(key)
        row, _ = PlatformSetting.objects.select_for_update().get_or_create(
            key=key, defaults={"value": {}}
        )
        row.value = {**row.value, **data}
        row.save()
        record(request.user, f"{key}.edited", row, {
            name: {"old": old[name], "new": item} for name, item in data.items() if old[name] != item
        })
        return self.get(request, key)


class Site(PublicView, APIView):
    """What the public pages need from the settings."""

    def get(self, request):
        homepage, platform = setting("homepage"), setting("platform")
        slugs = dict(
            Business.objects.published().filter(pk__in=homepage["featured"]).values_list("pk", "slug")
        )
        return Response({
            "platform": platform,
            "homepage": {
                **homepage,
                "banners": [b for b in homepage["banners"] if b["is_visible"]],
                "featured": [slugs[pk] for pk in homepage["featured"] if pk in slugs],
            },
        })
