from django.utils import timezone
from rest_framework import serializers

from apps.billing.placements import plan_of
from apps.services.models import BusinessService

from .models import Business


class SearchParams(serializers.Serializer):
    """Validates query parameters for every business endpoint."""

    q = serializers.CharField(max_length=120, required=False, allow_blank=True)
    category = serializers.SlugField(required=False)
    city = serializers.SlugField(required=False)
    district = serializers.SlugField(required=False)
    lat = serializers.FloatField(min_value=-90, max_value=90, required=False)
    lng = serializers.FloatField(min_value=-180, max_value=180, required=False)
    radius = serializers.FloatField(min_value=0.1, max_value=50, required=False, help_text="km")
    bbox = serializers.CharField(required=False, help_text="west,south,east,north")
    min_rating = serializers.FloatField(min_value=1, max_value=5, required=False)
    min_price = serializers.IntegerField(min_value=0, max_value=2_000_000_000, required=False)
    max_price = serializers.IntegerField(min_value=0, max_value=2_000_000_000, required=False)
    open = serializers.ChoiceField(["now", "today"], required=False)
    verified = serializers.BooleanField(required=False, default=False)
    placement = serializers.ChoiceField(["HOMEPAGE"], required=False)
    sort = serializers.ChoiceField(
        ["recommended", "nearest", "rating", "reviews", "price", "newest"], required=False
    )

    def validate_bbox(self, value):
        try:
            west, south, east, north = (float(part) for part in value.split(","))
        except ValueError as error:
            raise serializers.ValidationError("Use west,south,east,north.") from error
        if not (-180 <= west < east <= 180 and -90 <= south < north <= 90):
            raise serializers.ValidationError("The box is empty or out of range.")
        return west, south, east, north

    def validate(self, attrs):
        if ("lat" in attrs) != ("lng" in attrs):
            raise serializers.ValidationError("lat and lng go together.")
        return attrs


class ServiceSerializer(serializers.ModelSerializer):
    names = serializers.DictField(child=serializers.CharField())

    class Meta:
        model = BusinessService
        fields = ["id", "names", "description", "price", "duration_minutes"]


class BusinessSerializer(serializers.ModelSerializer):
    category = serializers.SlugRelatedField("slug", read_only=True)
    category_names = serializers.DictField(source="category.names")
    district = serializers.CharField(source="location.district.slug")
    district_names = serializers.DictField(source="location.district.names")
    city = serializers.CharField(source="location.district.city.slug")
    city_names = serializers.DictField(source="location.district.city.names")
    address = serializers.CharField(source="location.address")
    lat = serializers.FloatField(source="location.point.y")
    lng = serializers.FloatField(source="location.point.x")
    distance_km = serializers.SerializerMethodField()
    rating = serializers.FloatField(source="rating_average")
    services = ServiceSerializer(many=True)
    hours = serializers.SerializerMethodField()
    # Paid for anywhere: always shown with a label.
    is_sponsored = serializers.BooleanField()
    # Paid for in this very list, which is why it stands at the top.
    promoted_in = serializers.CharField()

    class Meta:
        model = Business
        fields = [
            "slug", "name", "description", "category", "category_names", "district",
            "district_names", "city", "city_names", "address", "lat", "lng", "distance_km", "rating",
            "review_count", "cover_url", "services", "hours", "is_identity_verified",
            "is_sponsored", "promoted_in", "is_sample", "is_unclaimed",
        ]

    def get_distance_km(self, business) -> float:
        return round(business.distance.km, 2)

    def get_hours(self, business) -> list[list[int] | None]:
        """Seven entries, Monday first; null is a day off. A break adds two numbers."""
        week = [None] * 7
        for row in business.working_hours.all():
            week[row.weekday] = [row.opens_at, row.closes_at]
            if row.break_start is not None:
                week[row.weekday] += [row.break_start, row.break_end]
        return week


class BusinessDetailSerializer(BusinessSerializer):
    """Adds what only the profile page shows."""

    logo_url = serializers.SerializerMethodField()
    photos = serializers.SerializerMethodField()
    employees = serializers.SerializerMethodField()
    offers = serializers.SerializerMethodField()

    class Meta(BusinessSerializer.Meta):
        fields = [*BusinessSerializer.Meta.fields, "phone", "telegram", "instagram", "website",
                  "logo_url", "photos", "employees", "offers", "accepts_bookings",
                  "google_place_id"]

    def get_logo_url(self, business) -> str:
        return next((m.image.url for m in business.media.all() if m.kind == "LOGO"), "")

    def get_photos(self, business) -> list[str]:
        """Interior first, then portfolio."""
        kinds = ("INTERIOR", "PORTFOLIO")
        found = [m for m in business.media.all() if m.kind in kinds]
        return [m.image.url for m in sorted(found, key=lambda m: kinds.index(m.kind))]

    def get_employees(self, business) -> list[dict]:
        return [
            {"id": e.pk, "name": e.name, "specialty": e.specialty,
             "services": [service.pk for service in e.services.all()]}
            for e in business.employees.all()
        ]

    def get_offers(self, business) -> list[dict]:
        today = timezone.localdate()
        valid = [offer for offer in business.offers.all() if offer.valid_until >= today]
        if not valid or not plan_of(business).offers:
            return []
        return [{"id": o.pk, "title": o.title, "text": o.text, "valid_until": o.valid_until} for o in valid]
