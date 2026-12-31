from django.contrib.gis.geos import Point
from django.utils.text import slugify
from rest_framework import serializers

from apps.accounts.models import User
from apps.accounts.phone import PhoneField
from apps.billing.models import SubscriptionPlan
from apps.businesses.change_views import ChangeRequestSerializer
from apps.businesses.models import Business, BusinessOwner
from apps.businesses.text import to_latin
from apps.categories.models import BusinessCategory
from apps.locations.models import City, District
from apps.translation import LANGUAGES

from .models import DEFAULTS, AdminAuditLog

NAMES = ["name_uz", "name_ru", "name_en"]


class BusinessRow(serializers.ModelSerializer):
    """One line of the business table."""

    category_names = serializers.DictField(source="category.names")
    district_names = serializers.SerializerMethodField()
    owner_name = serializers.CharField(allow_null=True)
    is_withheld = serializers.BooleanField()
    plan = serializers.CharField(source="plan_code")

    class Meta:
        model = Business
        fields = ["id", "name", "slug", "category_names", "district_names", "owner_name",
                  "publication_status", "is_withheld", "is_phone_verified", "is_identity_verified",
                  "is_ownership_verified", "is_sample", "created_at", "plan"]

    def get_district_names(self, business) -> dict | None:
        return business.location.district.names if hasattr(business, "location") else None


class BusinessFilters(serializers.Serializer):
    q = serializers.CharField(required=False, allow_blank=True, max_length=100)
    category = serializers.SlugField(required=False)
    district = serializers.SlugField(required=False)
    status = serializers.ChoiceField(Business.Status.choices, required=False)
    verified = serializers.ChoiceField(["phone", "identity", "ownership", "none"], required=False)
    withheld = serializers.BooleanField(required=False)
    plan = serializers.ChoiceField(SubscriptionPlan.Code.choices, required=False)


class StatusAction(serializers.Serializer):
    action = serializers.ChoiceField(["publish", "unpublish", "suspend", "restore", "delete"])
    note = serializers.CharField(max_length=300, required=False, allow_blank=True, default="")


class OwnerAssignment(serializers.Serializer):
    phone = PhoneField()
    role = serializers.ChoiceField(BusinessOwner.Role.choices, default="PRIMARY")


class OwnerSerializer(serializers.ModelSerializer):
    businesses = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["id", "full_name", "phone_number", "email", "phone_verified_at", "is_active",
                  "created_at", "businesses"]

    def get_businesses(self, user) -> list[dict]:
        return [
            {"id": link.business_id, "name": link.business.name, "role": link.ownership_role,
             "publication_status": link.business.publication_status}
            for link in user.businesses.all()
            if link.is_active and link.business.publication_status != Business.Status.DELETED
        ]


class SlugFromName(serializers.ModelSerializer):
    """Creates the slug once from the Latin name. It never changes: links depend on it."""

    def new_slug(self, data) -> str:
        base = slugify(to_latin(data.get("name_en") or data["name_uz"]))[:40] or "item"
        used = set(self.Meta.model.objects.filter(slug__startswith=base).values_list("slug", flat=True))
        slug, number = base, 1
        while slug in used:
            number += 1
            slug = f"{base}-{number}"
        return slug

    def create(self, data):
        return super().create({**data, "slug": self.new_slug(data)})


class CategoryAdmin(SlugFromName):
    parent = serializers.PrimaryKeyRelatedField(
        queryset=BusinessCategory.objects.filter(parent=None), allow_null=True, required=False
    )
    position = serializers.IntegerField(min_value=0, max_value=999, required=False)
    business_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = BusinessCategory
        fields = ["id", "slug", *NAMES, "parent", "keywords", "position", "is_active",
                  "business_count"]
        read_only_fields = ["slug"]

    def validate_parent(self, parent):
        # Two levels only.
        if parent and self.instance and (
            parent == self.instance or self.instance.children.exists()
        ):
            raise serializers.ValidationError("Has subcategories.", code="category_depth")
        return parent


class DistrictAdmin(SlugFromName):
    lat = serializers.FloatField(source="centre.y", min_value=-90, max_value=90)
    lng = serializers.FloatField(source="centre.x", min_value=-180, max_value=180)
    business_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = District
        fields = ["id", "slug", *NAMES, "lat", "lng", "business_count"]
        read_only_fields = ["slug"]

    def validate(self, attrs):
        centre = attrs.pop("centre", None)
        if centre:
            old = self.instance and self.instance.centre
            attrs["centre"] = Point(
                centre.get("x", old and old.x), centre.get("y", old and old.y), srid=4326
            )
        return attrs

    def create(self, data):
        return super().create({**data, "city": self.context["city"]})


class CityAdmin(serializers.ModelSerializer):
    districts = serializers.SerializerMethodField()

    class Meta:
        model = City
        fields = ["id", "slug", *NAMES, "is_active", "districts"]
        read_only_fields = ["slug", "is_active"]

    def get_districts(self, city) -> list[dict]:
        return DistrictAdmin(self.context["districts"].filter(city=city), many=True).data


class AdminChangeRequest(ChangeRequestSerializer):
    requested_by_name = serializers.CharField(source="requested_by.full_name")
    requested_by_phone = serializers.CharField(source="requested_by.phone_number")
    is_priority = serializers.BooleanField(default=False)

    class Meta(ChangeRequestSerializer.Meta):
        fields = [*ChangeRequestSerializer.Meta.fields, "requested_by_name", "requested_by_phone",
                  "is_priority"]


class Decision(serializers.Serializer):
    decision = serializers.ChoiceField(["approve", "reject", "ask"])
    note = serializers.CharField(max_length=500, required=False, allow_blank=True, default="")

    def validate(self, attrs):
        if attrs["decision"] != "approve" and not attrs["note"]:
            raise serializers.ValidationError({"note": "Explain it."}, code="required")
        return attrs


class AuditSerializer(serializers.ModelSerializer):
    actor_name = serializers.CharField(source="actor.full_name")

    class Meta:
        model = AdminAuditLog
        fields = ["id", "actor_name", "action", "target_type", "target_id", "target_label",
                  "changes", "note", "created_at"]


class TextField(serializers.Serializer):
    """One text in every language. A blank one falls back to the built-in text."""

    def __init__(self, *, max_length: int, **kwargs):
        super().__init__(**kwargs)
        for language in LANGUAGES:
            self.fields[language] = serializers.CharField(
                max_length=max_length, allow_blank=True, default=""
            )


class BannerSerializer(serializers.Serializer):
    title = TextField(max_length=80)
    body = TextField(max_length=240, default=dict)
    action = TextField(max_length=40, default=dict)
    # A page of this site or a secure address, so a banner cannot run script.
    link = serializers.RegexField(
        r"^(/(?![/\\])[^\s]*|https://[^\s]+)$", max_length=300, allow_blank=True, default=""
    )
    is_visible = serializers.BooleanField(default=True)

    def validate(self, attrs):
        if not attrs["title"]["uz"]:
            raise serializers.ValidationError({"title": {"uz": "Required."}}, code="required")
        return attrs


class SectionSerializer(serializers.Serializer):
    key = serializers.ChoiceField([s["key"] for s in DEFAULTS["homepage"]["sections"]])
    is_visible = serializers.BooleanField()


class HomepageSerializer(serializers.Serializer):
    hero_title = TextField(max_length=90, required=False)
    hero_subtitle = TextField(max_length=200, required=False)
    banners = BannerSerializer(many=True, required=False, max_length=5)
    featured = serializers.ListField(child=serializers.IntegerField(), max_length=8, required=False)
    sections = SectionSerializer(many=True, required=False)

    def validate_featured(self, ids):
        public = set(Business.objects.published().filter(pk__in=ids).values_list("pk", flat=True))
        if len(set(ids)) != len(ids) or set(ids) - public:
            raise serializers.ValidationError("Only public businesses, once each.", code="not_public")
        return ids

    def validate_sections(self, sections):
        known = {s["key"] for s in DEFAULTS["homepage"]["sections"]}
        if len(sections) != len(known) or {s["key"] for s in sections} != known:
            raise serializers.ValidationError("Every section once.", code="invalid")
        return sections


class PlatformSerializer(serializers.Serializer):
    contact_email = serializers.EmailField(allow_blank=True, required=False)
    support_phone = PhoneField(allow_blank=True, required=False)
    min_description = serializers.IntegerField(min_value=0, max_value=500, required=False)
    min_photos = serializers.IntegerField(min_value=0, max_value=10, required=False)
    booking_notice = serializers.IntegerField(min_value=0, max_value=72, required=False)
    booking_window = serializers.IntegerField(min_value=7, max_value=60, required=False)
    booking_cancel = serializers.IntegerField(min_value=0, max_value=72, required=False)
    review_window = serializers.IntegerField(min_value=7, max_value=365, required=False)
    reviews_checked_first = serializers.BooleanField(required=False)
