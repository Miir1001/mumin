"""Invoices, and what a confirmed one switches on.

confirm() is the only way to a subscription or a running campaign. Its callers are
the signed provider webhooks, the Super Admin for a bank transfer, and the test
provider, which exists in development only. Nothing the browser reports counts.
"""

from datetime import datetime, time, timedelta
from decimal import Decimal

from django.conf import settings
from django.db import transaction
from django.db.models import Max
from django.utils import timezone
from rest_framework.exceptions import APIException

from apps.businesses.models import Business
from apps.notifications.service import notify_managers

from .models import AdCampaign, BusinessSubscription, Payment, SubscriptionPlan

PERIOD_DAYS = {Payment.Period.MONTH: 30, Payment.Period.YEAR: 365}
# An unpaid invoice stops being payable after this. Prices may change meanwhile.
PAYABLE_FOR = timedelta(hours=24)
RENEW_WITHIN = timedelta(days=7)

Status = Payment.Status


class BillingConflict(APIException):
    """Codes: not_published, plan_unavailable, already_queued, not_payable, wrong_status, replaced."""

    status_code = 409
    default_code = "wrong_status"
    default_detail = "Not possible now."


def _is_open(payment: Payment) -> bool:
    return payment.status == Status.PENDING and (
        payment.campaign is None or payment.campaign.status == AdCampaign.Status.APPROVED
    )


def is_payable(payment: Payment) -> bool:
    """May a payment be started now? One that has started may still finish later."""
    return (
        _is_open(payment)
        and payment.created_at > timezone.now() - PAYABLE_FOR
        and payment.business.publication_status == Business.Status.PUBLISHED
    )


def lock_payment(pk: int) -> Payment:
    """Always the business first: whatever touches its money then waits its turn."""
    business_id = Payment.objects.values_list("business_id", flat=True).get(pk=pk)
    business = Business.objects.select_for_update().get(pk=business_id)
    payment = Payment.objects.select_for_update(of=("self",)).select_related("plan", "campaign").get(pk=pk)
    payment.business = business
    return payment


# --- Asking for money


def _invoice(business: Business, user, amount: int, **purpose) -> Payment:
    """Reuses an open invoice for the same thing, and cancels one that is out of date.
    `business` must be locked."""
    same_kind = business.payments.filter(status=Status.PENDING)
    same_kind = (
        same_kind.filter(campaign=purpose["campaign"]) if "campaign" in purpose
        else same_kind.filter(campaign=None)
    )
    for old in same_kind.select_related("campaign"):
        old.business = business
        if is_payable(old) and old.amount == amount and all(
            getattr(old, name) == value for name, value in purpose.items()
        ):
            return old
        old.status = Status.CANCELLED
        old.save(update_fields=["status"])
    return Payment.objects.create(business=business, created_by=user, amount=amount, **purpose)


@transaction.atomic
def buy_plan(business: Business, user, plan: SubscriptionPlan, period: str) -> Payment:
    if business.publication_status != Business.Status.PUBLISHED:
        raise BillingConflict(code="not_published")
    if not plan.is_active or plan.code == SubscriptionPlan.Code.FREE:
        raise BillingConflict(code="plan_unavailable")
    current = list(business.subscriptions.unfinished().select_related("plan"))
    if len(current) > 1 and plan.rank <= current[0].plan.rank:
        raise BillingConflict(code="already_queued")
    amount = plan.yearly_price if period == Payment.Period.YEAR else plan.monthly_price
    return _invoice(business, user, amount, plan=plan, period=period)


@transaction.atomic
def pay_campaign(campaign: AdCampaign, business: Business, user) -> Payment:
    if business.publication_status != Business.Status.PUBLISHED:
        raise BillingConflict(code="not_published")
    if campaign.status != AdCampaign.Status.APPROVED or campaign.starts_at:
        raise BillingConflict(code="not_payable")
    return _invoice(business, user, campaign.price, campaign=campaign)


# --- Receiving it


@transaction.atomic
def confirm(payment_pk: int, provider: str, note: str = "", received: bool = False) -> Payment:
    """Marks an invoice paid and switches on what it was for. Safe to call twice."""
    if provider == Payment.Provider.TEST and not settings.DEBUG:
        raise BillingConflict("Test payments are for development only.", code="not_payable")
    payment = lock_payment(payment_pk)
    if payment.status == Status.PAID and payment.provider == provider:
        return payment
    # A provider can still be told no. A bank transfer has already arrived.
    published = payment.business.publication_status == Business.Status.PUBLISHED
    if not _is_open(payment) or not (published or received):
        raise BillingConflict(code="not_payable")
    payment.status, payment.provider = Status.PAID, provider
    payment.paid_at, payment.note = timezone.now(), note
    payment.save()
    if payment.campaign:
        _start_campaign(payment.campaign)
    else:
        _start_subscription(payment)
    notify_managers(payment.business, "PAYMENT_CONFIRMED", primary_only=True, amount=payment.amount)
    return payment


def _start_campaign(campaign: AdCampaign) -> None:
    """The full time that was paid for, even if the payment came after the chosen day."""
    wanted = timezone.make_aware(datetime.combine(campaign.requested_start, time.min))
    before = AdCampaign.objects.unfinished().filter(
        business=campaign.business_id, placement=campaign.placement
    ).aggregate(last=Max("ends_at"))["last"]
    campaign.starts_at = max(filter(None, [wanted, timezone.now(), before]))
    campaign.ends_at = campaign.starts_at + timedelta(days=campaign.days)
    campaign.save(update_fields=["starts_at", "ends_at"])


def _start_subscription(payment: Payment) -> None:
    now = timezone.now()
    days = PERIOD_DAYS[payment.period]
    daily = Decimal(payment.amount) / days
    length = timedelta(days=days)
    current = list(payment.business.subscriptions.unfinished().select_related("plan"))
    upgrade = bool(current) and payment.plan.rank > current[0].plan.rank
    if upgrade:
        # Unused days are worth what they cost, and buy days of the new plan.
        for old in current:
            left = (old.ends_at - max(old.starts_at, now)) / timedelta(days=1)
            length += timedelta(days=float(Decimal(left) * old.daily_price / daily))
    start = now if upgrade or not current else current[-1].ends_at
    new = BusinessSubscription.objects.create(
        business=payment.business, plan=payment.plan, payment=payment,
        starts_at=start, ends_at=start + length, daily_price=daily,
    )
    if upgrade:
        payment.business.subscriptions.filter(pk__in=[old.pk for old in current]).update(
            ended_at=now, replaced_by=new
        )


# --- Giving it back


@transaction.atomic
def refund(payment_pk: int, note: str = "") -> Payment:
    """Records that the money went back, and takes away what it paid for."""
    payment = lock_payment(payment_pk)
    if payment.status == Status.REFUNDED:
        return payment
    if payment.status != Status.PAID:
        raise BillingConflict(code="wrong_status")
    now = timezone.now()
    if payment.campaign:
        campaign = payment.campaign
        campaign.status = AdCampaign.Status.TERMINATED
        campaign.save(update_fields=["status"])
    else:
        subscription = payment.subscription
        if subscription.replaced_by_id:
            # Its value sits in the newer subscription. That one has to go first.
            raise BillingConflict(code="replaced")
        if subscription.ended_at is None:
            subscription.ended_at = now
            subscription.save(update_fields=["ended_at"])
        _restore_replaced(subscription, now)
        _close_gaps(payment.business, now)
    payment.status, payment.refunded_at = Status.REFUNDED, now
    if note:
        payment.note = note
    payment.save(update_fields=["status", "refunded_at", "note"])
    return payment


def _restore_replaced(subscription: BusinessSubscription, now) -> None:
    """Undoing an upgrade brings back the days that were left when it happened."""
    for old in subscription.replaced.all():
        left = old.ends_at - max(old.starts_at, old.ended_at)
        if old.starts_at >= old.ended_at:
            # A moment ahead, so it still counts as waiting for its turn.
            old.starts_at = max(old.starts_at, now + timedelta(seconds=1))
            old.ends_at = old.starts_at + left
        else:
            old.ends_at = now + left
        old.ended_at = old.replaced_by = None
        old.save()


def _close_gaps(business: Business, now) -> None:
    """Later subscriptions follow each other without a gap or an overlap."""
    cursor = now
    for row in business.subscriptions.unfinished():
        if row.starts_at > now:
            length = row.ends_at - row.starts_at
            row.starts_at, row.ends_at = cursor, cursor + length
            row.save(update_fields=["starts_at", "ends_at"])
        cursor = row.ends_at
