"""Plans for everyone, and what owners buy. Every query starts from managed_by(user)."""

from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.generics import ListAPIView
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IsBusinessOwner
from apps.administration.views import valid
from apps.businesses.models import Business, BusinessOwner
from apps.businesses.owner_views import lock, require_primary
from apps.notifications.service import notify_admin
from apps.public import PublicView

from .checkout import checkout_url, providers
from .models import AdCampaign, AdProduct, Payment, SubscriptionPlan
from .payments import (
    RENEW_WITHIN,
    BillingConflict,
    buy_plan,
    confirm,
    is_payable,
    lock_payment,
    pay_campaign,
)
from .serializers import (
    CampaignInput,
    CampaignSerializer,
    PaymentSerializer,
    PlanOrder,
    PlanSerializer,
    ProductSerializer,
)

Phase = AdCampaign.Status


class Plans(PublicView, APIView):
    def get(self, request):
        plans = SubscriptionPlan.objects.filter(is_active=True)
        return Response(PlanSerializer(plans, many=True).data)


class OwnerView:
    permission_classes = [IsBusinessOwner]

    def managed(self):
        return Business.objects.managed_by(self.request.user)


def subscription_state(business, now) -> dict:
    """Needs `subscriptions` prefetched."""
    rows = [s for s in business.subscriptions.all() if s.ended_at is None and s.ends_at > now]
    running = next((s for s in rows if s.starts_at <= now), None)
    waiting = next((s for s in rows if s.starts_at > now), None)
    last = rows[-1] if rows else None
    return {
        "business_id": business.pk, "business_name": business.name,
        "publication_status": business.publication_status,
        "plan": running.plan.code if running else "FREE",
        "starts_at": running and running.starts_at, "ends_at": running and running.ends_at,
        "next": waiting and {
            "plan": waiting.plan.code, "starts_at": waiting.starts_at, "ends_at": waiting.ends_at,
        },
        "is_cancelled": bool(last and last.cancelled_at),
        "renew_soon": bool(last and not last.cancelled_at and last.ends_at < now + RENEW_WITHIN),
    }


class Subscriptions(OwnerView, APIView):
    """The plan of every business this account manages."""

    def get(self, request):
        found = self.managed().exclude(publication_status=Business.Status.DRAFT).prefetch_related(
            "subscriptions__plan"
        ).order_by("name", "pk")
        primary = set(BusinessOwner.objects.filter(
            user=request.user, is_active=True, ownership_role=BusinessOwner.Role.PRIMARY
        ).values_list("business_id", flat=True))
        now = timezone.now()
        return Response([
            {**subscription_state(b, now), "is_primary": b.pk in primary} for b in found
        ])


class Renewal(serializers.Serializer):
    is_cancelled = serializers.BooleanField()


class BusinessPlan(OwnerView, APIView):
    @transaction.atomic
    def post(self, request, pk):
        """Creates an invoice. Nothing is switched on before it is paid."""
        business = lock(request.user, pk)
        require_primary(business, request.user)
        data = valid(PlanOrder, request.data).validated_data
        plan = SubscriptionPlan.objects.get(code=data["plan"])
        payment = buy_plan(business, request.user, plan, data["period"])
        return Response(PaymentSerializer(payment).data, status=201)

    @transaction.atomic
    def patch(self, request, pk):
        """Cancelling keeps the plan until the paid time ends. It can be taken back until then."""
        business = lock(request.user, pk)
        require_primary(business, request.user)
        cancelled = valid(Renewal, request.data).validated_data["is_cancelled"]
        if not business.subscriptions.unfinished().update(
            cancelled_at=timezone.now() if cancelled else None
        ):
            raise BillingConflict(code="wrong_status")
        return Response(status=204)


class Products(OwnerView, APIView):
    def get(self, request):
        return Response(ProductSerializer(AdProduct.objects.filter(is_active=True), many=True).data)


class BusinessCampaigns(OwnerView, APIView):
    def get(self, request, pk):
        business = get_object_or_404(self.managed(), pk=pk)
        found = business.campaigns.select_related("business")[:100]
        return Response(CampaignSerializer(found, many=True).data)

    @transaction.atomic
    def post(self, request, pk):
        business = lock(request.user, pk)
        require_primary(business, request.user)
        if business.publication_status != Business.Status.PUBLISHED:
            raise BillingConflict(code="not_published")
        data = valid(CampaignInput, request.data).validated_data
        product = AdProduct.objects.filter(placement=data["placement"], is_active=True).first()
        if product is None:
            raise BillingConflict(code="product_unavailable")
        self.refuse_overlap(business, product, data["start"])
        campaign = AdCampaign.objects.create(
            business=business, name=data["name"], placement=product.placement, days=product.days,
            price=product.price, requested_start=data["start"], created_by=request.user,
        )
        notify_admin("ADMIN_CAMPAIGN", business=business.name, campaign=campaign.name)
        return Response(CampaignSerializer(campaign).data, status=201)

    @staticmethod
    def refuse_overlap(business, product, start) -> None:
        """Two campaigns for the same place at the same time would waste the owner's money."""
        for other in business.campaigns.filter(placement=product.placement, status__in=AdCampaign.OPEN):
            begins = timezone.localdate(other.starts_at) if other.starts_at else other.requested_start
            ends = timezone.localdate(other.ends_at) if other.ends_at else begins + timedelta(days=other.days)
            if start < ends and begins < start + timedelta(days=product.days):
                raise ValidationError({"start": "Overlaps another campaign."}, code="campaign_overlap")


class OwnCampaign(OwnerView, APIView):
    def locked(self, request, pk):
        campaign = get_object_or_404(
            AdCampaign.objects.filter(business__in=self.managed().values("pk")), pk=pk
        )
        business = lock(request.user, campaign.business_id)
        require_primary(business, request.user)
        return AdCampaign.objects.select_for_update().get(pk=pk), business

    @transaction.atomic
    def post(self, request, pk):
        campaign, business = self.locked(request, pk)
        payment = pay_campaign(campaign, business, request.user)
        return Response(PaymentSerializer(payment).data, status=201)

    @transaction.atomic
    def delete(self, request, pk):
        campaign, _ = self.locked(request, pk)
        if campaign.status not in (Phase.PENDING, Phase.APPROVED) or campaign.starts_at:
            raise BillingConflict(code="wrong_status")
        campaign.status = Phase.CANCELLED
        campaign.save(update_fields=["status"])
        campaign.payments.filter(status=Payment.Status.PENDING).update(status=Payment.Status.CANCELLED)
        return Response(status=204)


class PaymentsOfMine(OwnerView):
    def found(self):
        return Payment.objects.filter(business__in=self.managed().values("pk")).select_related(
            "business", "plan", "campaign"
        )


class OwnPayments(PaymentsOfMine, ListAPIView):
    serializer_class = PaymentSerializer

    def get_queryset(self):
        business = self.request.query_params.get("business", "")
        found = self.found()
        return found.filter(business=int(business)) if business.isdecimal() and len(business) < 19 else found


class OwnPayment(PaymentsOfMine, APIView):
    def get(self, request, pk):
        payment = get_object_or_404(self.found(), pk=pk)
        return Response({
            **PaymentSerializer(payment).data, "providers": providers() if is_payable(payment) else [],
        })

    @transaction.atomic
    def delete(self, request, pk):
        payment = lock_payment(get_object_or_404(self.found(), pk=pk).pk)
        if payment.status != Payment.Status.PENDING:
            raise BillingConflict(code="wrong_status")
        payment.status = Payment.Status.CANCELLED
        payment.save(update_fields=["status"])
        return Response(status=204)


class CheckoutInput(serializers.Serializer):
    provider = serializers.ChoiceField(["PAYME", "CLICK"])
    language = serializers.ChoiceField(["uz", "ru", "en"], default="uz")


class Checkout(PaymentsOfMine, APIView):
    def post(self, request, pk):
        payment = get_object_or_404(self.found(), pk=pk)
        data = valid(CheckoutInput, request.data).validated_data
        if data["provider"] not in providers() or not is_payable(payment):
            raise BillingConflict(code="not_payable")
        return Response({"url": checkout_url(payment, **data)})


class TestPayment(PaymentsOfMine, APIView):
    """Development only: stands in for a provider so the flow can be tried. No money moves."""

    def post(self, request, pk):
        payment = get_object_or_404(self.found(), pk=pk)
        if not settings.DEBUG or not is_payable(payment):
            raise BillingConflict(code="not_payable")
        confirm(payment.pk, Payment.Provider.TEST)
        return Response(status=204)
