from datetime import timedelta

from django.utils import timezone
from rest_framework import serializers

from apps.businesses.models import Business, BusinessEmployee

from .models import Appointment, BookingBlock
from .service import cancel_until

MAX_BLOCK = timedelta(days=60)


class BookingInput(serializers.Serializer):
    business = serializers.SlugField()
    service = serializers.IntegerField()
    employee = serializers.IntegerField(required=False, allow_null=True, default=None)
    starts_at = serializers.DateTimeField()
    name = serializers.CharField(min_length=2, max_length=120)
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class CustomerAppointment(serializers.ModelSerializer):
    """What the customer sees."""

    business = serializers.SerializerMethodField()
    can_cancel = serializers.SerializerMethodField()
    can_review = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = ["id", "business", "service_names", "price", "employee_name", "starts_at", "ends_at",
                  "status", "note", "reason", "cancelled_by_customer", "can_cancel", "can_review"]

    def get_business(self, row) -> dict:
        business = row.business
        location = getattr(business, "location", None)
        return {
            "slug": business.slug, "name": business.name, "category": business.category.slug,
            "cover_url": business.cover_url, "phone": business.phone,
            "address": location.address if location else "",
            "is_public": business.publication_status == Business.Status.PUBLISHED,
        }

    def get_can_cancel(self, row) -> bool:
        until = cancel_until(row)
        return until is not None and timezone.now() < until

    def get_can_review(self, row) -> bool:
        return getattr(row, "can_review", False)


class BusinessAppointment(serializers.ModelSerializer):
    """What the business and the Super Admin see."""

    business_id = serializers.IntegerField()
    business_name = serializers.CharField(source="business.name")
    customer_phone = serializers.CharField(source="customer.phone_number")
    has_started = serializers.SerializerMethodField()

    class Meta:
        model = Appointment
        fields = ["id", "business_id", "business_name", "customer_name", "customer_phone", "note",
                  "service_names", "price", "employee", "employee_name", "starts_at", "ends_at",
                  "status", "reason", "cancelled_by_customer", "created_at", "has_started"]

    def get_has_started(self, row) -> bool:
        return row.starts_at <= timezone.now()


class Decision(serializers.Serializer):
    action = serializers.ChoiceField(["confirm", "decline", "cancel", "complete", "no_show"])
    reason = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if attrs["action"] in ("decline", "cancel") and not attrs["reason"]:
            raise serializers.ValidationError({"reason": "The customer needs a reason."}, code="required")
        return attrs


class BlockSerializer(serializers.ModelSerializer):
    employee = serializers.PrimaryKeyRelatedField(
        queryset=BusinessEmployee.objects.none(), allow_null=True, required=False, default=None
    )
    employee_name = serializers.CharField(source="employee.name", default="", read_only=True)

    class Meta:
        model = BookingBlock
        fields = ["id", "employee", "employee_name", "starts_at", "ends_at", "note"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if business := self.context.get("business"):
            self.fields["employee"].queryset = business.employees.all()

    def validate(self, attrs):
        if attrs["ends_at"] <= attrs["starts_at"]:
            raise serializers.ValidationError({"ends_at": "Must be later."}, code="end_before_start")
        if attrs["ends_at"] - attrs["starts_at"] > MAX_BLOCK or attrs["ends_at"] <= timezone.now():
            raise serializers.ValidationError({"ends_at": "Out of range."}, code="block_range")
        return attrs
