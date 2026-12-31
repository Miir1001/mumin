"""Plans, prices, payments and campaigns, for the Super Admin only."""

from datetime import timedelta

from django.db import transaction
from django.db.models import Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.phone import normalize_phone
from apps.administration.audit import record
from apps.administration.views import AdminView, valid
from apps.businesses.models import Business, BusinessOwner
from apps.notifications.service import notify_managers

from .models import AdCampaign, AdProduct, BusinessSubscription, Payment, SubscriptionPlan
from .payments import RENEW_WITHIN, BillingConflict, confirm, lock_payment, refund
from .serializers import AdminPayment, CampaignSerializer, PlanAdmin, ProductAdmin


class PricedItems(AdminView, APIView):
    """A fixed set: rows can be edited, not added or removed."""

    model = serializer_class = None
    kind = ""

    def get(self, request):
        return Response(self.serializer_class(self.model.objects.all(), many=True).data)


class PricedItem(PricedItems):
    http_method_names = ["patch"]

    @transaction.atomic
    def patch(self, request, pk):
        item = get_object_or_404(self.model.objects.select_for_update(), pk=pk)
        old = self.serializer_class(item).data
        valid(self.serializer_class, request.data, item, partial=True).save()
        new = self.serializer_class(item).data
        if changes := {
            name: {"old": old[name], "new": new[name]} for name in new if old[name] != new[name]
        }:
            record(request.user, f"{self.kind}.edited", item, changes)
        return Response(new)


class AdminPlans(PricedItems):
    model, serializer_class, kind = SubscriptionPlan, PlanAdmin, "plan"


class AdminPlan(PricedItem):
    model, serializer_class, kind = SubscriptionPlan, PlanAdmin, "plan"


class AdminProducts(PricedItems):
    model, serializer_class, kind = AdProduct, ProductAdmin, "ad_product"


class AdminProduct(PricedItem):
    model, serializer_class, kind = AdProduct, ProductAdmin, "ad_product"


def matching(q: str) -> Q:
    """By business name, or by the phone of someone who manages it."""
    match = Q(business__name__icontains=q)
    if phone := normalize_phone(q):
        match |= Q(Exists(BusinessOwner.objects.filter(
            business=OuterRef("business"), is_active=True, user__phone_number=phone
        )))
    return match


class SearchedList(AdminView, ListAPIView):
    def search(self, found):
        q = self.request.query_params.get("q", "").strip()[:100]
        return found.filter(matching(q)) if q else found


class SubscriptionRow(serializers.ModelSerializer):
    business_id = serializers.IntegerField()
    business_name = serializers.CharField(source="business.name")
    plan = serializers.CharField(source="plan.code")
    period = serializers.CharField(source="payment.period")
    amount = serializers.IntegerField(source="payment.amount")
    provider = serializers.CharField(source="payment.provider")
    state = serializers.SerializerMethodField()

    class Meta:
        model = BusinessSubscription
        fields = ["id", "business_id", "business_name", "plan", "period", "amount", "provider",
                  "starts_at", "ends_at", "state", "cancelled_at"]

    def get_state(self, row) -> str:
        now = timezone.now()
        if row.ended_at:
            return "REPLACED" if row.replaced_by_id else "REFUNDED"
        return "SCHEDULED" if row.starts_at > now else "ACTIVE" if row.ends_at > now else "EXPIRED"


class AdminSubscriptions(SearchedList):
    serializer_class = SubscriptionRow

    def get_queryset(self):
        found = BusinessSubscription.objects.all()
        params, now = self.request.query_params, timezone.now()
        status = params.get("status")
        if status == "active":
            found = found.running()
        elif status == "ending":
            found = found.running().filter(ends_at__lt=now + RENEW_WITHIN)
        elif status == "expired":
            found = found.filter(ended_at=None, ends_at__lte=now)
        if params.get("plan") in ("PRO", "PLUS"):
            found = found.filter(plan__code=params["plan"])
        return self.search(found).select_related("business", "plan", "payment").order_by("-id")


class AdminPayments(SearchedList):
    serializer_class = AdminPayment

    def get_queryset(self):
        found = Payment.objects.select_related("business", "plan", "campaign", "created_by")
        params = self.request.query_params
        if params.get("status") in Payment.Status.values:
            found = found.filter(status=params["status"])
        if params.get("provider") in Payment.Provider.values:
            found = found.filter(provider=params["provider"])
        return self.search(found)


class Reason(serializers.Serializer):
    note = serializers.CharField(min_length=2, max_length=300)


class PaymentAction(AdminView, APIView):
    """`confirm` a bank transfer that arrived, or record a `refund` that was sent."""

    @transaction.atomic
    def post(self, request, pk, action):
        payment = lock_payment(get_object_or_404(Payment, pk=pk).pk)
        old = payment.status
        note = valid(Reason, request.data).validated_data["note"]
        # A repeated click must not look like a second payment in the log.
        if old != (Payment.Status.PENDING if action == "confirm" else Payment.Status.PAID):
            raise BillingConflict(code="wrong_status")
        if action == "confirm":
            payment = confirm(pk, Payment.Provider.MANUAL, note, received=True)
        else:
            payment = refund(pk, note)
        record(request.user, f"payment.{action}", payment, {
            "status": {"old": old, "new": payment.status},
            "amount": {"old": None, "new": payment.amount},
        }, note)
        return Response(AdminPayment(payment).data)


class AdminCampaigns(SearchedList):
    serializer_class = CampaignSerializer

    def get_queryset(self):
        found = AdCampaign.objects.select_related("business")
        params, now = self.request.query_params, timezone.now()
        approved = Q(status=AdCampaign.Status.APPROVED)
        phases = {
            "AWAITING_PAYMENT": approved & Q(starts_at=None),
            "SCHEDULED": approved & Q(starts_at__gt=now),
            "RUNNING": approved & Q(starts_at__lte=now, ends_at__gt=now),
            "FINISHED": approved & Q(ends_at__lte=now),
            **{s: Q(status=s) for s in AdCampaign.Status.values if s != AdCampaign.Status.APPROVED},
        }
        if params.get("status") in phases:
            found = found.filter(phases[params["status"]])
        return self.search(found)


class CampaignInput(serializers.Serializer):
    action = serializers.ChoiceField(["approve", "reject", "suspend", "resume", "terminate"])
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")


class CampaignAction(AdminView, APIView):
    S = AdCampaign.Status
    ALLOWED = {
        "approve": ((S.PENDING,), S.APPROVED), "reject": ((S.PENDING,), S.REJECTED),
        "suspend": ((S.APPROVED,), S.SUSPENDED), "resume": ((S.SUSPENDED,), S.APPROVED),
        "terminate": ((S.APPROVED, S.SUSPENDED), S.TERMINATED),
    }

    @transaction.atomic
    def post(self, request, pk):
        data = valid(CampaignInput, request.data).validated_data
        action, note = data["action"], data["note"]
        # Also keeps a payment from being confirmed at the same moment.
        Business.objects.select_for_update().get(pk=get_object_or_404(AdCampaign, pk=pk).business_id)
        campaign = AdCampaign.objects.select_related("business").get(pk=pk)
        now, old = timezone.now(), campaign.status
        allowed, new = self.ALLOWED[action]
        if old not in allowed or (old == self.S.APPROVED and campaign.ends_at and campaign.ends_at <= now):
            raise BillingConflict(code="wrong_status")
        if action in ("reject", "suspend", "terminate") and not note:
            raise ValidationError({"note": "The owner needs a reason."}, code="required")
        if action == "suspend":
            campaign.suspended_at = now
        elif action == "resume":
            if campaign.ends_at:
                # The paused time is given back.
                paused = max(now - max(campaign.suspended_at, campaign.starts_at), timedelta())
                campaign.ends_at += paused
            campaign.suspended_at = None
        campaign.status, campaign.review_note = new, note
        campaign.save()
        if new == self.S.TERMINATED:
            campaign.payments.filter(status=Payment.Status.PENDING).update(status=Payment.Status.CANCELLED)
        if message := {"approve": "CAMPAIGN_APPROVED", "reject": "CAMPAIGN_REJECTED",
                       "suspend": "CAMPAIGN_STOPPED", "terminate": "CAMPAIGN_STOPPED"}.get(action):
            notify_managers(campaign.business, message, primary_only=True, campaign=campaign.name, note=note)
        record(request.user, f"campaign.{action}", campaign, {"status": {"old": old, "new": new}}, note)
        return Response(CampaignSerializer(campaign).data)
