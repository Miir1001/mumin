from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from apps.translation import LANGUAGES, TranslatedName


class Placement(models.TextChoices):
    """Where a paid business is put first. Every such listing is labelled."""

    FEATURED = "FEATURED"  # Recommended lists without search words
    CATEGORY = "CATEGORY"  # Recommended lists of its category
    SEARCH = "SEARCH"  # Recommended results of a text search
    MAP = "MAP"  # The map and its list
    HOMEPAGE = "HOMEPAGE"  # The featured section of the homepage


class SubscriptionPlan(TranslatedName):
    """Three fixed rows, created by a migration. The Super Admin edits them."""

    class Code(models.TextChoices):
        FREE = "FREE"
        PRO = "PRO"
        PLUS = "PLUS"

    code = models.CharField(max_length=4, choices=Code, unique=True)
    # A higher rank is an upgrade.
    rank = models.PositiveSmallIntegerField(unique=True)
    description_uz = models.CharField(max_length=300, blank=True)
    description_ru = models.CharField(max_length=300, blank=True)
    description_en = models.CharField(max_length=300, blank=True)
    # UZS.
    monthly_price = models.PositiveIntegerField()
    yearly_price = models.PositiveIntegerField()
    # Off: no new purchases. Paid subscriptions run on.
    is_active = models.BooleanField(default=True)

    # What the plan includes.
    placements = ArrayField(models.CharField(max_length=8, choices=Placement), default=list, blank=True)
    max_photos = models.PositiveSmallIntegerField()
    advanced_analytics = models.BooleanField(default=False)
    insights = models.BooleanField(default=False)
    offers = models.BooleanField(default=False)
    manager_accounts = models.PositiveSmallIntegerField(default=0)
    priority_support = models.BooleanField(default=False)

    class Meta:
        ordering = ["rank"]
        constraints = [
            models.CheckConstraint(
                condition=Q(code="FREE", monthly_price=0, yearly_price=0, is_active=True)
                | (~Q(code="FREE") & Q(monthly_price__gt=0, yearly_price__gt=0)),
                name="only_the_free_plan_is_free",
            )
        ]

    @property
    def descriptions(self) -> dict[str, str]:
        return {lang: getattr(self, f"description_{lang}") or self.description_uz for lang in LANGUAGES}


class AdProduct(TranslatedName):
    """One product per placement, created by a migration. The Super Admin edits them."""

    placement = models.CharField(max_length=8, choices=Placement, unique=True)
    days = models.PositiveSmallIntegerField()
    price = models.PositiveIntegerField(help_text="UZS")
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["pk"]
        constraints = [
            models.CheckConstraint(condition=Q(days__gt=0, price__gt=0), name="ad_product_costs_money")
        ]


class RunningQuerySet(models.QuerySet):
    def running(self):
        now = timezone.now()
        return self.filter(self.model.LIVE, starts_at__lte=now, ends_at__gt=now)

    def unfinished(self):
        """Running now or paid for later."""
        return self.filter(self.model.LIVE, ends_at__gt=timezone.now())


class AdCampaign(models.Model):
    """Approved first, paid second, and only then running."""

    class Status(models.TextChoices):
        PENDING = "PENDING"
        APPROVED = "APPROVED"
        REJECTED = "REJECTED"
        SUSPENDED = "SUSPENDED"
        TERMINATED = "TERMINATED"
        CANCELLED = "CANCELLED"

    LIVE = Q(status="APPROVED")
    OPEN = (Status.PENDING, Status.APPROVED, Status.SUSPENDED)

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="campaigns"
    )
    name = models.CharField(max_length=80)
    # Copied from the product, so a later edit does not change a campaign.
    placement = models.CharField(max_length=8, choices=Placement)
    days = models.PositiveSmallIntegerField()
    price = models.PositiveIntegerField()
    requested_start = models.DateField()
    status = models.CharField(max_length=10, choices=Status, default=Status.PENDING)
    review_note = models.CharField(max_length=500, blank=True)
    # Set by the confirmed payment. Without them a campaign never runs.
    starts_at = models.DateTimeField(null=True)
    ends_at = models.DateTimeField(null=True)
    suspended_at = models.DateTimeField(null=True)
    impressions = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.PROTECT, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    objects = RunningQuerySet.as_manager()

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["business", "placement", "ends_at"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(starts_at=None, ends_at=None) | Q(ends_at__gt=F("starts_at")),
                name="campaign_ends_after_start",
            )
        ]

    def __str__(self) -> str:
        return self.name


class Payment(models.Model):
    """One invoice, for a subscription or for a campaign. payments.py is the only writer."""

    class Status(models.TextChoices):
        PENDING = "PENDING"
        PAID = "PAID"
        CANCELLED = "CANCELLED"
        REFUNDED = "REFUNDED"

    class Provider(models.TextChoices):
        PAYME = "PAYME"
        CLICK = "CLICK"
        MANUAL = "MANUAL"  # A bank transfer the Super Admin saw arrive
        TEST = "TEST"  # Development only. Never counted as revenue

    class Period(models.TextChoices):
        MONTH = "MONTH"
        YEAR = "YEAR"

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.PROTECT, related_name="payments"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    plan = models.ForeignKey(SubscriptionPlan, null=True, on_delete=models.PROTECT, related_name="+")
    period = models.CharField(max_length=5, choices=Period, blank=True)
    campaign = models.ForeignKey(
        AdCampaign, null=True, on_delete=models.PROTECT, related_name="payments"
    )
    amount = models.PositiveIntegerField(help_text="UZS")
    status = models.CharField(max_length=9, choices=Status, default=Status.PENDING)
    provider = models.CharField(max_length=6, choices=Provider, blank=True)
    note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True)
    refunded_at = models.DateTimeField(null=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(plan__isnull=False, campaign=None) & ~Q(period="")
                | Q(plan=None, campaign__isnull=False, period=""),
                name="payment_is_for_one_thing",
            ),
            models.CheckConstraint(
                condition=Q(status__in=["PENDING", "CANCELLED"], paid_at=None)
                | (Q(status__in=["PAID", "REFUNDED"], paid_at__isnull=False) & ~Q(provider="")),
                name="paid_payment_has_date_and_provider",
            ),
            models.UniqueConstraint(
                fields=["campaign"], condition=Q(status__in=["PENDING", "PAID"]),
                name="one_open_payment_per_campaign",
            ),
            models.UniqueConstraint(
                fields=["business"], condition=Q(status="PENDING", campaign=None),
                name="one_open_plan_payment_per_business",
            ),
        ]

    def __str__(self) -> str:
        return f"#{self.pk}"


class ProviderTransaction(models.Model):
    """The provider's side of a payment. One invoice can have several attempts."""

    class State(models.TextChoices):
        CREATED = "CREATED"
        PERFORMED = "PERFORMED"
        CANCELLED = "CANCELLED"
        REFUNDED = "REFUNDED"

    payment = models.ForeignKey(Payment, on_delete=models.PROTECT, related_name="transactions")
    provider = models.CharField(max_length=6, choices=Payment.Provider)
    external_id = models.CharField(max_length=64)
    state = models.CharField(max_length=9, choices=State, default=State.CREATED)
    # The provider's own clock, in milliseconds.
    external_time = models.BigIntegerField(null=True)
    reason = models.SmallIntegerField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    performed_at = models.DateTimeField(null=True)
    cancelled_at = models.DateTimeField(null=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["provider", "external_id"], name="one_row_per_provider_transaction"
            )
        ]


class BusinessSubscription(models.Model):
    """A paid stretch of a plan. No row means the free plan. Expiry needs no job."""

    LIVE = Q(ended_at=None)

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="subscriptions"
    )
    plan = models.ForeignKey(SubscriptionPlan, on_delete=models.PROTECT, related_name="+")
    # Never without a payment, so nothing else can switch a plan on.
    payment = models.OneToOneField(Payment, on_delete=models.PROTECT, related_name="subscription")
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    # What a day cost. An upgrade turns unused days into days of the new plan.
    daily_price = models.DecimalField(max_digits=12, decimal_places=4)
    # Cut short by an upgrade or a refund.
    ended_at = models.DateTimeField(null=True)
    replaced_by = models.ForeignKey(
        "self", null=True, on_delete=models.PROTECT, related_name="replaced"
    )
    # Cancelled by the owner: it runs to its end, without reminders to renew.
    cancelled_at = models.DateTimeField(null=True)

    objects = RunningQuerySet.as_manager()

    class Meta:
        ordering = ["starts_at"]
        indexes = [models.Index(fields=["business", "ends_at"])]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="subscription_ends_after_start"
            )
        ]
