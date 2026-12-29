import re

from django.contrib.gis.geos import Point
from django.db import transaction
from rest_framework import serializers

from apps.accounts.phone import PhoneField
from apps.categories.models import BusinessCategory
from apps.locations.models import District
from apps.services.models import BusinessService

from .models import Business, BusinessLocation, BusinessMedia, BusinessWorkingHour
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
    price = serializers.IntegerField(min_value=1000, max_value=100_000_000)
    duration_minutes = serializers.IntegerField(min_value=5, max_value=720)

    class Meta:
        model = BusinessService
        fields = ["name_uz", "name_ru", "name_en", "description", "price", "duration_minutes"]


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

    class Meta:
        model = Business
        fields = [
            "id", "slug", "publication_status", "is_withheld", "is_phone_verified",
            "is_identity_verified", "name", "category", "description", "location", "phone",
            "telegram", "instagram", "website", "services", "working_hours", "media", "missing",
            "updated_at",
        ]
        read_only_fields = [
            "id", "slug", "publication_status", "is_phone_verified", "is_identity_verified",
        ]

    def get_is_withheld(self, business) -> bool:
        return any(flag.resolved_at is None for flag in business.flags.all())

    def get_missing(self, business) -> list[dict]:
        return missing_steps(business)

    def validate_working_hours(self, days):
        if len({day["weekday"] for day in days}) != len(days):
            raise serializers.ValidationError("Each day once.", code="duplicate_day")
        return days

    @transaction.atomic
    def update(self, business, data):
        location = data.pop("location", None)
        services = data.pop("services", None)
        hours = data.pop("working_hours", None)
        if "phone" in data:
            # Only the number the owner proved by SMS counts as verified.
            data["is_phone_verified"] = data["phone"] == self.context["request"].user.phone_number
        for name, value in data.items():
            setattr(business, name, value)
        business.save()
        if location is not None:
            BusinessLocation.objects.update_or_create(business=business, defaults=location)
        if services is not None:
            business.services.all().delete()
            for service in services:
                BusinessService.objects.create(business=business, **service)
        if hours is not None:
            business.working_hours.all().delete()
            BusinessWorkingHour.objects.bulk_create(
                BusinessWorkingHour(business=business, **day) for day in hours
            )
        return business
