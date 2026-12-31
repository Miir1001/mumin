from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from .models import AdCampaign, AdProduct, Payment, Placement, SubscriptionPlan
from .payments import PAYABLE_FOR, is_payable

NAMES = ["name_uz", "name_ru", "name_en"]
DESCRIPTIONS = ["description_uz", "description_ru", "description_en"]
MAX_PRICE = 1_000_000_000

PLAN_LIMITS = ["placements", "max_photos", "advanced_analytics", "insights", "offers",
               "manager_accounts", "priority_support"]


class PlanSerializer(serializers.ModelSerializer):
    names = serializers.DictField()
    descriptions = serializers.DictField()

    class Meta:
        model = SubscriptionPlan
        fields = ["code", "names", "descriptions", "monthly_price", "yearly_price", "is_active",
                  *PLAN_LIMITS]


class PlanAdmin(serializers.ModelSerializer):
    monthly_price = serializers.IntegerField(min_value=0, max_value=MAX_PRICE)
    yearly_price = serializers.IntegerField(min_value=0, max_value=MAX_PRICE)
    placements = serializers.ListField(child=serializers.ChoiceField(Placement.choices), max_length=5)
    max_photos = serializers.IntegerField(min_value=1, max_value=200)
    manager_accounts = serializers.IntegerField(min_value=0, max_value=50)

    class Meta:
        model = SubscriptionPlan
        fields = ["id", "code", *NAMES, *DESCRIPTIONS, "monthly_price", "yearly_price", "is_active",
                  *PLAN_LIMITS]
        read_only_fields = ["code"]

    def validate_placements(self, kinds):
        return [kind for kind in Placement.values if kind in kinds]

    def validate(self, attrs):
        new = {name: attrs.get(name, getattr(self.instance, name))
               for name in ("monthly_price", "yearly_price", "is_active", "placements")}
        if self.instance.code == SubscriptionPlan.Code.FREE:
            # A listing without a subscription must stay possible, free and unpromoted.
            for name, fixed in (("monthly_price", 0), ("yearly_price", 0), ("is_active", True),
                                ("placements", [])):
                if new[name] != fixed:
                    raise serializers.ValidationError({name: "Fixed on the free plan."}, code="free_plan")
        else:
            for name in ("monthly_price", "yearly_price"):
                if not new[name]:
                    raise serializers.ValidationError({name: "A paid plan."}, code="required")
        return attrs


class ProductSerializer(serializers.ModelSerializer):
    names = serializers.DictField()

    class Meta:
        model = AdProduct
        fields = ["placement", "names", "days", "price"]


class ProductAdmin(serializers.ModelSerializer):
    price = serializers.IntegerField(min_value=1, max_value=MAX_PRICE)
    days = serializers.IntegerField(min_value=1, max_value=365)

    class Meta:
        model = AdProduct
        fields = ["id", "placement", *NAMES, "days", "price", "is_active"]
        read_only_fields = ["placement"]


class PaymentSerializer(serializers.ModelSerializer):
    business_id = serializers.IntegerField()
    business_name = serializers.CharField(source="business.name")
    plan = serializers.CharField(source="plan.code", default=None)
    plan_names = serializers.DictField(source="plan.names", default=None)
    campaign = serializers.CharField(source="campaign.name", default=None)
    placement = serializers.CharField(source="campaign.placement", default=None)
    status = serializers.SerializerMethodField()
    expires_at = serializers.SerializerMethodField()

    class Meta:
        model = Payment
        fields = ["id", "business_id", "business_name", "plan", "plan_names", "period", "campaign",
                  "placement", "amount", "status", "provider", "created_at", "expires_at", "paid_at",
                  "refunded_at"]

    def get_status(self, payment) -> str:
        """EXPIRED is a pending invoice that can no longer be paid online."""
        expired = payment.status == Payment.Status.PENDING and not is_payable(payment)
        return "EXPIRED" if expired else payment.status

    def get_expires_at(self, payment):
        return payment.created_at + PAYABLE_FOR


class AdminPayment(PaymentSerializer):
    payer_name = serializers.CharField(source="created_by.full_name")
    payer_phone = serializers.CharField(source="created_by.phone_number")
    # A late bank transfer can still be confirmed by hand.
    can_confirm = serializers.SerializerMethodField()

    class Meta(PaymentSerializer.Meta):
        fields = [*PaymentSerializer.Meta.fields, "payer_name", "payer_phone", "note", "can_confirm"]

    def get_can_confirm(self, payment) -> bool:
        return payment.status == Payment.Status.PENDING and (
            payment.campaign is None or payment.campaign.status == AdCampaign.Status.APPROVED
        )


class CampaignSerializer(serializers.ModelSerializer):
    business_id = serializers.IntegerField(read_only=True)
    business_name = serializers.CharField(source="business.name", read_only=True)
    phase = serializers.SerializerMethodField()

    class Meta:
        model = AdCampaign
        fields = ["id", "business_id", "business_name", "name", "placement", "days", "price",
                  "requested_start", "starts_at", "ends_at", "phase", "review_note", "impressions",
                  "clicks", "created_at"]

    def get_phase(self, campaign) -> str:
        """The status, with an approved campaign split by whether it is paid and when it runs."""
        if campaign.status != AdCampaign.Status.APPROVED:
            return campaign.status
        if campaign.starts_at is None:
            return "AWAITING_PAYMENT"
        now = timezone.now()
        if campaign.starts_at > now:
            return "SCHEDULED"
        return "RUNNING" if campaign.ends_at > now else "FINISHED"


class CampaignInput(serializers.Serializer):
    placement = serializers.ChoiceField(Placement.choices)
    name = serializers.CharField(min_length=2, max_length=80)
    start = serializers.DateField()

    def validate_start(self, day):
        today = timezone.localdate()
        if not today <= day <= today + timedelta(days=90):
            raise serializers.ValidationError("Within 90 days.", code="start_out_of_range")
        return day


class PlanOrder(serializers.Serializer):
    plan = serializers.ChoiceField(["PRO", "PLUS"])
    period = serializers.ChoiceField(Payment.Period.choices)
