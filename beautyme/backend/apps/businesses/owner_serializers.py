import re
from datetime import timedelta

from django.contrib.gis.geos import Point
from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from apps.accounts.phone import PhoneField
from apps.billing.models import SubscriptionPlan
from apps.billing.placements import plan_of
from apps.categories.models import BusinessCategory
from apps.locations.models import District
from apps.services.models import BusinessService

from .models import (
    Business,
    BusinessEmployee,
    BusinessLocation,
    BusinessMedia,
    BusinessOffer,
    BusinessOwner,
    BusinessWorkingHour,
    ModerationFlag,
)
from .publishing import missing_steps, outside_city

DAY = 1440


class UsernameField(serializers.CharField):
    """Accepts a username, @username or a profile link."""

    default_error_messages = {"invalid_username": "Enter a username or a profile link."}

    def __init__(self, *, hosts: str, pattern: str, **kwargs):
        self.prefix = re.compile(rf"^(https?://)?(www\.)?({hosts})/|^@", re.IGNORECASE)
        self.pattern = re.compile(pattern)
        super().__init__(max_length=100, **kwargs)

    def to_internal_value(self, data):
        text = super().to_internal_value(data)
        name = re.split(r"[/?#]", self.prefix.sub("", text), maxsplit=1)[0]
        if text and not self.pattern.match(name):
            self.fail("invalid_username")
        return name


class WebsiteField(serializers.URLField):
    def to_internal_value(self, data):
        if isinstance(data, str) and data.strip() and "://" not in data:
            data = f"https://{data.strip()}"
        return super().to_internal_value(data)

    def run_validation(self, data=serializers.empty):
        value = super().run_validation(data)
        if value and not re.match(r"https?://", value, re.IGNORECASE):
            raise serializers.ValidationError("Use a web address.", code="invalid")
        return value


class LocationSerializer(serializers.ModelSerializer):
    district = serializers.SlugRelatedField(
        "slug", queryset=District.objects.filter(city__is_active=True).select_related("city")
    )
    address = serializers.CharField(min_length=5, max_length=200)
    lat = serializers.FloatField(min_value=-90, max_value=90, source="point.y")
    lng = serializers.FloatField(min_value=-180, max_value=180, source="point.x")

    class Meta:
        model = BusinessLocation
        fields = ["district", "address", "lat", "lng"]

    def validate(self, attrs):
        point = Point(attrs["point"]["x"], attrs["point"]["y"], srid=4326)
        if outside_city(point, attrs["district"].city):
            raise serializers.ValidationError({"lat": "Outside the city."}, code="outside_city")
        return {"district": attrs["district"], "address": attrs["address"], "point": point}


class ServiceInput(serializers.ModelSerializer):
    # Keeps a service, and the employees assigned to it, when it is only edited.
    id = serializers.IntegerField(required=False)
    price = serializers.IntegerField(min_value=1000, max_value=100_000_000)
    duration_minutes = serializers.IntegerField(min_value=5, max_value=720)

    class Meta:
        model = BusinessService
        fields = ["id", "name_uz", "name_ru", "name_en", "description", "price", "duration_minutes"]


class HoursInput(serializers.ModelSerializer):
    weekday = serializers.IntegerField(min_value=0, max_value=6)
    opens_at = serializers.IntegerField(min_value=0, max_value=DAY - 1)
    closes_at = serializers.IntegerField(min_value=1, max_value=2 * DAY)

    class Meta:
        model = BusinessWorkingHour
        fields = ["weekday", "opens_at", "closes_at", "break_start", "break_end"]

    def validate(self, day):
        opens, closes = day["opens_at"], day["closes_at"]
        if not opens < closes <= opens + DAY:
            raise serializers.ValidationError({"closes_at": "Must be later."}, code="hours_order")
        start, end = day.get("break_start"), day.get("break_end")
        if (start is None) != (end is None) or (
            start is not None and not opens < start < end < closes
        ):
            raise serializers.ValidationError({"break_start": "Outside hours."}, code="break_order")
        return day


def reject_repeated_days(days):
    if days and len({day["weekday"] for day in days}) != len(days):
        raise serializers.ValidationError("Each day once.", code="duplicate_day")
    return days


class EmployeeSerializer(serializers.ModelSerializer):
    name = serializers.CharField(min_length=2, max_length=120)
    services = serializers.PrimaryKeyRelatedField(
        many=True, required=False, queryset=BusinessService.objects.none()
    )
    working_hours = HoursInput(many=True, required=False, allow_null=True, max_length=7)

    class Meta:
        model = BusinessEmployee
        fields = ["id", "name", "specialty", "services", "working_hours"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if business := self.context.get("business"):
            self.fields["services"].child_relation.queryset = business.services.all()

    def validate_working_hours(self, days):
        return reject_repeated_days(days)

    def create(self, data):
        services = data.pop("services", [])
        employee = BusinessEmployee.objects.create(business=self.context["business"], **data)
        employee.services.set(services)
        return employee

    def update(self, employee, data):
        if "services" in data:
            employee.services.set(data.pop("services"))
        for name, value in data.items():
            setattr(employee, name, value)
        employee.save()
        return employee


class OfferSerializer(serializers.ModelSerializer):
    title = serializers.CharField(min_length=2, max_length=80)

    class Meta:
        model = BusinessOffer
        fields = ["id", "title", "text", "valid_until"]

    def validate_valid_until(self, day):
        today = timezone.localdate()
        if not today <= day <= today + timedelta(days=180):
            raise serializers.ValidationError("Within 180 days.", code="date_out_of_range")
        return day


class ManagerInput(serializers.Serializer):
    phone = PhoneField()


class MediaSerializer(serializers.ModelSerializer):
    url = serializers.CharField(source="image.url")

    class Meta:
        model = BusinessMedia
        fields = ["id", "kind", "url", "width", "height"]


class OwnerBusinessSerializer(serializers.ModelSerializer):
    """The owner's view of a listing. Status and verification can only be read."""

    category = serializers.SlugRelatedField(
        "slug", queryset=BusinessCategory.objects.filter(is_active=True)
    )
    name = serializers.CharField(min_length=2, max_length=120)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    location = LocationSerializer(required=False)
    phone = PhoneField(required=False, allow_blank=True)
    telegram = UsernameField(
        hosts=r"t\.me|telegram\.me", pattern=r"^[A-Za-z]\w{4,31}$", required=False, allow_blank=True
    )
    instagram = UsernameField(
        hosts=r"instagram\.com", pattern=r"^[\w.]{1,30}$", required=False, allow_blank=True
    )
    website = WebsiteField(max_length=200, required=False, allow_blank=True)
    services = ServiceInput(many=True, required=False, max_length=60)
    working_hours = HoursInput(many=True, required=False, max_length=7)
    media = MediaSerializer(many=True, read_only=True)
    is_withheld = serializers.SerializerMethodField()
    missing = serializers.SerializerMethodField()
    plan = serializers.SerializerMethodField()
    max_photos = serializers.SerializerMethodField()

    class Meta:
        model = Business
        fields = [
            "id", "slug", "publication_status", "is_withheld", "is_phone_verified",
            "is_identity_verified", "name", "category", "description", "location", "phone",
            "telegram", "instagram", "website", "services", "working_hours", "media", "missing",
            "is_ownership_verified", "status_note", "updated_at", "plan", "max_photos",
        ]
        read_only_fields = [
            "id", "slug", "publication_status", "is_phone_verified", "is_identity_verified",
            "is_ownership_verified", "status_note",
        ]

    def get_is_withheld(self, business) -> bool:
        return any(flag.resolved_at is None for flag in business.flags.all())

    def get_plan(self, business) -> str:
        return getattr(business, "plan_code", None) or plan_of(business).code

    def get_max_photos(self, business) -> int:
        limits = self.context.setdefault("photo_limits", {})
        code = self.get_plan(business)
        if code not in limits:
            limits.update(SubscriptionPlan.objects.values_list("code", "max_photos"))
        return limits[code]

    def get_missing(self, business) -> list[dict]:
        return missing_steps(business)

    def validate_working_hours(self, days):
        return reject_repeated_days(days)

    @transaction.atomic
    def update(self, business, data):
        location = data.pop("location", None)
        services = data.pop("services", None)
        hours = data.pop("working_hours", None)
        for name, value in data.items():
            setattr(business, name, value)
        business.save()
        if "phone" in data:
            business.refresh_phone_verified()
        if location is not None:
            BusinessLocation.objects.update_or_create(business=business, defaults=location)
        if services is not None:
            existing = {service.pk: service for service in business.services.all()}
            for item in services:
                service = existing.pop(item.pop("id", None), None) or BusinessService(business=business)
                for name, value in item.items():
                    setattr(service, name, value)
                service.save()
            business.services.filter(pk__in=existing).delete()
        if hours is not None:
            business.working_hours.all().delete()
            BusinessWorkingHour.objects.bulk_create(
                BusinessWorkingHour(business=business, **day) for day in hours
            )
        return business


class OwnerLinkSerializer(serializers.ModelSerializer):
    id = serializers.IntegerField(source="user.pk")
    full_name = serializers.CharField(source="user.full_name")
    phone_number = serializers.CharField(source="user.phone_number")

    class Meta:
        model = BusinessOwner
        fields = ["id", "full_name", "phone_number", "ownership_role"]


class FlagSerializer(serializers.ModelSerializer):
    class Meta:
        model = ModerationFlag
        fields = ["reason", "details", "created_at", "resolved_at"]


class AdminBusinessSerializer(OwnerBusinessSerializer):
    """Everything about a listing, including what its owner must not see or set."""

    owners = serializers.SerializerMethodField()
    flags = FlagSerializer(many=True, read_only=True)

    class Meta(OwnerBusinessSerializer.Meta):
        fields = [*OwnerBusinessSerializer.Meta.fields, "owners", "flags", "is_sample",
                  "created_at", "published_at"]
        read_only_fields = [
            "id", "slug", "publication_status", "is_phone_verified", "status_note", "is_sample",
            "created_at", "published_at",
        ]

    def get_owners(self, business) -> list[dict]:
        links = business.owners.filter(is_active=True).select_related("user")
        return OwnerLinkSerializer(links.order_by("-ownership_role"), many=True).data
