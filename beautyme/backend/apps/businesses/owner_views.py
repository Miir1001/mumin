"""Endpoints for owners. Every query starts from Business.objects.managed_by(user)."""

import uuid
from contextlib import contextmanager

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import APIException, ErrorDetail, ValidationError
from rest_framework.generics import (
    ListCreateAPIView,
    RetrieveUpdateDestroyAPIView,
    get_object_or_404,
)
from rest_framework.parsers import MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import CanManageBusinesses, IsBusinessOwner, UploadThrottle
from apps.accounts.models import User
from apps.administration.audit import record
from apps.billing.placements import plan_of, with_plan
from apps.notifications.service import notify_managers

from .changes import assign_owner, find_owner, location_value, snapshot
from .images import process_image
from .models import Business, BusinessMedia, BusinessOffer, BusinessOwner
from .owner_serializers import (
    AdminBusinessSerializer,
    EmployeeSerializer,
    ManagerInput,
    MediaSerializer,
    OfferSerializer,
    OwnerBusinessSerializer,
)
from .publishing import missing_steps, publish, recheck

MAX_DRAFTS = 5
MAX_EMPLOYEES = 50
MAX_OFFERS = 3
GALLERY = (BusinessMedia.Kind.INTERIOR, BusinessMedia.Kind.PORTFOLIO)


class NotEditable(APIException):
    """Codes: not_draft, suspended, being_checked, primary_only, plan_required, too_many_managers,
    employee_booked."""

    status_code = 409
    default_code = "not_draft"
    default_detail = "This listing cannot be changed now."


def is_admin(user) -> bool:
    return user.role == User.Role.SUPER_ADMIN


def owned(user):
    return with_plan(Business.objects.managed_by(user)).select_related(
        "category", "location__district"
    ).prefetch_related("services", "working_hours", "media", "flags", "employees")


def lock(user, pk: int) -> Business:
    """Someone else's business looks the same as one that does not exist."""
    return get_object_or_404(
        Business.objects.select_for_update(of=("self",)).filter(
            pk__in=Business.objects.managed_by(user).values("pk")
        ), pk=pk,
    )


def lock_draft(user, pk: int) -> Business:
    business = lock(user, pk)
    if business.publication_status != Business.Status.DRAFT:
        raise NotEditable()
    return business


def lock_editable(user, pk: int) -> Business:
    business = lock(user, pk)
    if not is_admin(user):
        if business.publication_status == Business.Status.SUSPENDED:
            raise NotEditable(code="suspended")
        if business.flags.filter(resolved_at=None).exists():
            raise NotEditable(code="being_checked")
    return business


def require_primary(business: Business, user) -> None:
    """Money and access are for the primary owner, not for managers."""
    if not business.owners.filter(
        user=user, is_active=True, ownership_role=BusinessOwner.Role.PRIMARY
    ).exists():
        raise NotEditable("Only the primary owner.", code="primary_only")


@contextmanager
def checked_edit(business: Business, user):
    """Wraps a change to a listing that may be public. Undoes it if a requirement breaks."""
    public = business.publication_status == Business.Status.PUBLISHED
    before = {item["code"] for item in missing_steps(business)} if public else set()
    yield
    # Prefetched rows are stale by now.
    fresh = Business.objects.get(pk=business.pk)
    if public:
        lost = [item for item in missing_steps(fresh) if item["code"] not in before]
        if lost:
            raise ValidationError({
                item["step"]: ErrorDetail("Required while public.", item["code"]) for item in lost
            })
    if is_admin(user):
        if hasattr(fresh, "location"):
            fresh.refresh_search_text()
    else:
        recheck(fresh)


def refuse_sensitive(business: Business, data: dict) -> None:
    """These go through a change request once the listing has left the draft stage."""
    old = snapshot(business)
    location = data.get("location")
    sensitive = {
        "location": location is not None and location_value(location) != old["LOCATION"],
        "phone": business.is_phone_verified and data.get("phone", business.phone) != business.phone,
        "name": business.is_identity_verified and data.get("name", business.name) != business.name,
    }
    if fields := [name for name, changed in sensitive.items() if changed]:
        raise ValidationError(dict.fromkeys(fields, "Request this change."), code="needs_review")


class OwnerBusinesses(ListCreateAPIView):
    permission_classes = [IsBusinessOwner]
    serializer_class = OwnerBusinessSerializer
    pagination_class = None

    def get_queryset(self):
        return owned(self.request.user).order_by("-updated_at")

    @transaction.atomic
    def perform_create(self, serializer):
        user = User.objects.select_for_update().get(pk=self.request.user.pk)
        drafts = Business.objects.managed_by(user).filter(publication_status=Business.Status.DRAFT)
        if drafts.count() >= MAX_DRAFTS:
            raise ValidationError({"name": "Finish or delete a draft first."}, code="too_many_drafts")
        data = serializer.validated_data
        business = Business.objects.create(
            name=data["name"], category=data["category"], description=data.get("description", ""),
            slug=f"draft-{uuid.uuid4().hex}",
        )
        BusinessOwner.objects.create(user=user, business=business)
        serializer.instance = business


class OwnerBusiness(RetrieveUpdateDestroyAPIView):
    """Each onboarding step saves its own fields with PATCH. So does the editor."""

    permission_classes = [CanManageBusinesses]
    http_method_names = ["get", "patch", "delete", "head", "options"]

    def get_queryset(self):
        return owned(self.request.user)

    def get_serializer_class(self):
        return AdminBusinessSerializer if is_admin(self.request.user) else OwnerBusinessSerializer

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        business = lock_editable(request.user, kwargs["pk"])
        admin = is_admin(request.user)
        old = self.get_serializer(self.get_object()).data if admin else {}
        serializer = self.get_serializer(business, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if not admin and business.publication_status != Business.Status.DRAFT:
            refuse_sensitive(business, serializer.validated_data)
        with checked_edit(business, request.user):
            changed = list(serializer.validated_data)
            serializer.save()
        new = self.get_serializer(self.get_object()).data
        if admin:
            record(request.user, "business.edited", business, {
                name: {"old": old.get(name), "new": new.get(name)}
                for name in changed if old.get(name) != new.get(name)
            })
        return Response(new)

    @transaction.atomic
    def destroy(self, request, *args, **kwargs):
        business = lock_draft(request.user, kwargs["pk"])
        business.publication_status = Business.Status.DELETED
        business.deleted_at = timezone.now()
        business.save()
        return Response(status=204)


class PublishBusiness(APIView):
    permission_classes = [IsBusinessOwner]

    @transaction.atomic
    def post(self, request, pk):
        business = lock_draft(request.user, pk)
        if missing := missing_steps(business):
            return Response({
                "code": "incomplete",
                "errors": [{"field": item["step"], "code": item["code"]} for item in missing],
            }, status=400)
        if publish(business):
            notify_managers(business, "BUSINESS_PUBLISHED")
        return Response(OwnerBusinessSerializer(owned(request.user).get(pk=pk)).data)


class MediaUpload(serializers.Serializer):
    kind = serializers.ChoiceField(BusinessMedia.Kind.choices)
    image = serializers.FileField()


class BusinessPhotos(APIView):
    permission_classes = [CanManageBusinesses]
    parser_classes = [MultiPartParser]
    throttle_classes = [UploadThrottle]

    def post(self, request, pk):
        get_object_or_404(Business.objects.managed_by(request.user), pk=pk)
        upload = MediaUpload(data=request.data)
        upload.is_valid(raise_exception=True)
        kind = upload.validated_data["kind"]
        # Slow, so it runs before the row is locked.
        content, checksum = process_image(upload.validated_data["image"], kind)
        with transaction.atomic():
            business = lock_editable(request.user, pk)
            # A smaller plan keeps the photos it has, but cannot add more.
            if kind in GALLERY and (
                business.media.filter(kind__in=GALLERY).count() >= plan_of(business).max_photos
            ):
                raise ValidationError({"image": "Too many photos."}, code="too_many_photos")
            with checked_edit(business, request.user):
                if kind not in GALLERY:
                    for old in business.media.filter(kind=kind):
                        remove_media(old)
                media = BusinessMedia.objects.create(
                    business=business, kind=kind, image=content, checksum=checksum
                )
                if kind == BusinessMedia.Kind.COVER:
                    business.cover_url = media.image.url
                    business.save(update_fields=["cover_url", "updated_at"])
            if is_admin(request.user):
                record(request.user, "business.photo_added", business, {"kind": kind})
        withheld = business.flags.filter(resolved_at=None).exists()
        return Response({**MediaSerializer(media).data, "is_withheld": withheld}, status=201)


class BusinessPhoto(APIView):
    permission_classes = [CanManageBusinesses]

    @transaction.atomic
    def delete(self, request, pk, media_pk):
        business = lock_editable(request.user, pk)
        media = get_object_or_404(business.media, pk=media_pk)
        with checked_edit(business, request.user):
            if media.kind == BusinessMedia.Kind.COVER:
                business.cover_url = ""
                business.save(update_fields=["cover_url", "updated_at"])
            remove_media(media)
        if is_admin(request.user):
            record(request.user, "business.photo_removed", business, {"kind": media.kind})
        return Response(status=204)


class Employees(APIView):
    permission_classes = [CanManageBusinesses]

    def get(self, request, pk):
        business = get_object_or_404(owned(request.user), pk=pk)
        found = business.employees.prefetch_related("services")
        return Response(EmployeeSerializer(found, many=True).data)

    @transaction.atomic
    def post(self, request, pk):
        business = lock_editable(request.user, pk)
        if business.employees.count() >= MAX_EMPLOYEES:
            raise ValidationError({"name": "Too many employees."}, code="too_many_employees")
        return save_employee(request, business, None, 201)


class Employee(APIView):
    permission_classes = [CanManageBusinesses]

    @transaction.atomic
    def patch(self, request, pk, employee_pk):
        business = lock_editable(request.user, pk)
        return save_employee(request, business, get_object_or_404(business.employees, pk=employee_pk))

    @transaction.atomic
    def delete(self, request, pk, employee_pk):
        business = lock_editable(request.user, pk)
        employee = get_object_or_404(business.employees, pk=employee_pk)
        ahead = employee.appointments.filter(status__in=["PENDING", "CONFIRMED"], ends_at__gt=timezone.now())
        if ahead.exists():
            raise NotEditable("Has visits ahead.", code="employee_booked")
        if is_admin(request.user):
            record(request.user, "business.employee_removed", business, {"name": employee.name})
        employee.delete()
        return Response(status=204)


def save_employee(request, business, employee, status=200) -> Response:
    serializer = EmployeeSerializer(
        employee, data=request.data, partial=employee is not None, context={"business": business}
    )
    serializer.is_valid(raise_exception=True)
    with checked_edit(business, request.user):
        serializer.save()
    if is_admin(request.user):
        record(request.user, "business.employee_saved", business, {"name": serializer.data["name"]})
    return Response(serializer.data, status=status)


class Offers(APIView):
    """Promotions on the profile. The plan decides whether visitors see them."""

    permission_classes = [CanManageBusinesses]

    def get(self, request, pk):
        business = get_object_or_404(Business.objects.managed_by(request.user), pk=pk)
        return Response(OfferSerializer(business.offers.all(), many=True).data)

    @transaction.atomic
    def post(self, request, pk):
        business = lock_editable(request.user, pk)
        if not plan_of(business).offers:
            raise NotEditable("Not in this plan.", code="plan_required")
        business.offers.filter(valid_until__lt=timezone.localdate()).delete()
        if business.offers.count() >= MAX_OFFERS:
            raise ValidationError({"title": "Remove one first."}, code="too_many_offers")
        serializer = OfferSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with checked_edit(business, request.user):
            serializer.save(business=business)
        if is_admin(request.user):
            record(request.user, "business.offer_added", business, {"title": serializer.data["title"]})
        return Response(serializer.data, status=201)


class Offer(APIView):
    permission_classes = [CanManageBusinesses]

    @transaction.atomic
    def delete(self, request, pk, offer_pk):
        business = lock_editable(request.user, pk)
        offer = get_object_or_404(BusinessOffer, business=business, pk=offer_pk)
        if is_admin(request.user):
            record(request.user, "business.offer_removed", business, {"title": offer.title})
        offer.delete()
        return Response(status=204)


class Managers(APIView):
    """Other owner accounts that may edit this business. Only the primary owner adds them."""

    permission_classes = [IsBusinessOwner]

    @staticmethod
    def links(business):
        return business.owners.filter(is_active=True, ownership_role=BusinessOwner.Role.MANAGER)

    def get(self, request, pk):
        business = get_object_or_404(Business.objects.managed_by(request.user), pk=pk)
        require_primary(business, request.user)
        return Response({
            "limit": plan_of(business).manager_accounts,
            "managers": [
                {"id": link.user_id, "full_name": link.user.full_name, "phone": link.user.phone_number}
                for link in self.links(business).select_related("user").order_by("pk")
            ],
        })

    @transaction.atomic
    def post(self, request, pk):
        business = lock_editable(request.user, pk)
        require_primary(business, request.user)
        if self.links(business).count() >= plan_of(business).manager_accounts:
            raise NotEditable("The plan allows no more.", code="too_many_managers")
        data = ManagerInput(data=request.data)
        data.is_valid(raise_exception=True)
        user = find_owner(data.validated_data["phone"])
        if business.owners.filter(user=user, is_active=True).exists():
            raise ValidationError({"phone": "Already here."}, code="already_manager")
        assign_owner(business, user, BusinessOwner.Role.MANAGER)
        return self.get(request, pk)


class Manager(APIView):
    permission_classes = [IsBusinessOwner]

    @transaction.atomic
    def delete(self, request, pk, user_pk):
        """Possible in every state, so access can always be taken away."""
        business = lock(request.user, pk)
        require_primary(business, request.user)
        link = get_object_or_404(Managers.links(business), user=user_pk)
        link.is_active = False
        link.save(update_fields=["is_active"])
        business.refresh_phone_verified()
        return Response(status=204)


def remove_media(media: BusinessMedia) -> None:
    """Deletes the file only once the row is really gone."""
    storage, name = media.image.storage, media.image.name
    media.delete()
    transaction.on_commit(lambda: storage.delete(name))
