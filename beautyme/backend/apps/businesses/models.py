import uuid

from django.conf import settings
from django.contrib.gis.db import models
from django.contrib.postgres.indexes import GinIndex, OpClass
from django.db.models import F, Q

from .text import normalize, to_latin


def image_path(media, filename: str) -> str:
    """A random name: the uploaded one is never used."""
    return f"businesses/{media.business_id}/{uuid.uuid4().hex}.webp"


class BusinessQuerySet(models.QuerySet):
    def published(self):
        return self.filter(publication_status=Business.Status.PUBLISHED)

    def managed_by(self, user):
        """Businesses this account may manage. Every owner endpoint starts here."""
        found = self.exclude(publication_status=Business.Status.DELETED)
        if user.role == user.Role.SUPER_ADMIN:
            return found
        return found.filter(owners__user=user, owners__is_active=True)


class Business(models.Model):
    class Status(models.TextChoices):
        DRAFT = "DRAFT"
        PUBLISHED = "PUBLISHED"
        UNPUBLISHED = "UNPUBLISHED"
        SUSPENDED = "SUSPENDED"
        DELETED = "DELETED"

    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    category = models.ForeignKey(
        "categories.BusinessCategory", on_delete=models.PROTECT, related_name="businesses"
    )
    publication_status = models.CharField(
        max_length=12, choices=Status, default=Status.DRAFT
    )
    is_phone_verified = models.BooleanField(default=False)
    is_identity_verified = models.BooleanField(default=False)
    is_ownership_verified = models.BooleanField(default=False)
    accepts_bookings = models.BooleanField(default=True)

    # Why the Super Admin hid the listing. The owner sees it.
    status_note = models.CharField(max_length=300, blank=True)

    # Contact details shown to the public.
    phone = models.CharField(max_length=13, blank=True, help_text="+998XXXXXXXXX")
    telegram = models.CharField(max_length=32, blank=True, help_text="Username without @")
    instagram = models.CharField(max_length=30, blank=True, help_text="Username without @")
    website = models.URLField(blank=True)

    # Copied from the COVER photo so lists need no extra query.
    cover_url = models.CharField(max_length=300, blank=True)

    # Written only by apps.reviews.rules.refresh_rating().
    rating_average = models.DecimalField(max_digits=2, decimal_places=1, null=True, blank=True)
    review_count = models.PositiveIntegerField(default=0)

    # Fictional record from the seed command.
    is_sample = models.BooleanField(default=False)

    # A real business copied from open map data. Nobody there has confirmed it yet.
    is_unclaimed = models.BooleanField(default=False)
    # Its id in that data. Kept after a claim or removal, so that it is never added twice.
    source_id = models.CharField(max_length=64, null=True, blank=True, unique=True, editable=False)
    # Google allows this id to be stored, and nothing else about the place.
    google_place_id = models.CharField(max_length=255, blank=True)

    search_text = models.TextField(blank=True, editable=False)
    # The name alone, in Latin letters, to recognise a search for this very business.
    name_key = models.CharField(max_length=400, blank=True, editable=False, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)
    published_at = models.DateTimeField(null=True, blank=True)
    deleted_at = models.DateTimeField(null=True, blank=True)

    objects = BusinessQuerySet.as_manager()

    class Meta:
        verbose_name_plural = "businesses"
        indexes = [
            models.Index(fields=["publication_status", "category"]),
            GinIndex(OpClass(F("search_text"), name="gin_trgm_ops"), name="business_search_trgm"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(rating_average=None) | Q(rating_average__range=(1, 5)),
                name="business_rating_between_1_and_5",
            )
        ]

    def __str__(self) -> str:
        return self.name

    def refresh_phone_verified(self) -> None:
        """True only if a manager of this business proved the number by SMS."""
        self.is_phone_verified = bool(self.phone) and self.owners.filter(
            is_active=True, user__phone_number=self.phone, user__phone_verified_at__isnull=False
        ).exists()
        self.save(update_fields=["is_phone_verified", "updated_at"])

    def refresh_search_text(self) -> None:
        """Call after the name, category, location or services change."""
        location = self.location
        parts = [self.name, to_latin(self.name), *location.district.names.values(), location.address]
        for category in filter(None, (self.category, self.category.parent)):
            parts.extend([category.keywords, *category.names.values()])
        for service in self.services.all():
            parts.extend(service.names.values())
        self.search_text = normalize(" ".join(dict.fromkeys(parts)))
        self.name_key = to_latin(self.name)[:400]
        self.save(update_fields=["search_text", "name_key", "updated_at"])


class BusinessLocation(models.Model):
    business = models.OneToOneField(Business, on_delete=models.CASCADE, related_name="location")
    district = models.ForeignKey(
        "locations.District", on_delete=models.PROTECT, related_name="business_locations"
    )
    address = models.CharField(max_length=200, blank=True)
    # Geography gives distances in metres. PointField adds a GiST index.
    point = models.PointField(geography=True)


class BusinessWorkingHour(models.Model):
    """One open day. A day without a row is a day off."""

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="working_hours")
    weekday = models.PositiveSmallIntegerField(help_text="0 is Monday")
    # Minutes since midnight. closes_at may pass 1440 for late closers.
    opens_at = models.PositiveSmallIntegerField()
    closes_at = models.PositiveSmallIntegerField()
    break_start = models.PositiveSmallIntegerField(null=True, blank=True)
    break_end = models.PositiveSmallIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["weekday"]
        constraints = [
            models.UniqueConstraint(fields=["business", "weekday"], name="one_row_per_weekday"),
            models.CheckConstraint(condition=Q(weekday__lte=6), name="weekday_between_0_and_6"),
            models.CheckConstraint(
                condition=Q(opens_at__lt=1440, closes_at__gt=F("opens_at"), closes_at__lte=2880),
                name="hours_in_order",
            ),
            models.CheckConstraint(
                condition=Q(break_start=None, break_end=None) | Q(
                    break_start__gt=F("opens_at"), break_end__gt=F("break_start"),
                    break_end__lt=F("closes_at"),
                ),
                name="break_inside_hours",
            ),
        ]


class BusinessOwner(models.Model):
    """Who may manage a business. The only source of that permission."""

    class Role(models.TextChoices):
        PRIMARY = "PRIMARY"
        MANAGER = "MANAGER"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="businesses"
    )
    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="owners")
    ownership_role = models.CharField(max_length=7, choices=Role, default=Role.PRIMARY)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["user", "business"], name="one_link_per_user_and_business"
            ),
            models.UniqueConstraint(
                fields=["business"], condition=Q(ownership_role="PRIMARY", is_active=True),
                name="one_primary_owner",
            ),
        ]


class BusinessMedia(models.Model):
    class Kind(models.TextChoices):
        LOGO = "LOGO"
        COVER = "COVER"
        INTERIOR = "INTERIOR"
        PORTFOLIO = "PORTFOLIO"

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="media")
    kind = models.CharField(max_length=9, choices=Kind)
    image = models.ImageField(upload_to=image_path, width_field="width", height_field="height")
    width = models.PositiveSmallIntegerField()
    height = models.PositiveSmallIntegerField()
    # Hash of the pixels as stored. Finds photos copied from another listing.
    checksum = models.CharField(max_length=64, db_index=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name_plural = "business media"
        ordering = ["id"]
        constraints = [
            models.UniqueConstraint(
                fields=["business", "kind"], condition=Q(kind__in=["LOGO", "COVER"]),
                name="one_logo_and_one_cover",
            )
        ]


class ModerationFlag(models.Model):
    """Why a listing was withheld. While one is open, only the Super Admin can publish."""

    class Reason(models.TextChoices):
        DUPLICATE = "DUPLICATE"
        COPIED_PHOTO = "COPIED_PHOTO"
        PROHIBITED_CONTENT = "PROHIBITED_CONTENT"

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="flags")
    reason = models.CharField(max_length=20, choices=Reason)
    # Internal note for the reviewer. Never sent to the owner.
    details = models.CharField(max_length=300)
    created_at = models.DateTimeField(auto_now_add=True)
    resolved_at = models.DateTimeField(null=True, blank=True)


class BusinessEmployee(models.Model):
    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="employees")
    name = models.CharField(max_length=120)
    specialty = models.CharField(max_length=120, blank=True)
    services = models.ManyToManyField(
        "services.BusinessService", blank=True, related_name="employees"
    )
    # Same shape as the business's own hours in the API. Null follows the business.
    working_hours = models.JSONField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["id"]


class BusinessOffer(models.Model):
    """A promotion on the profile. Shown while the plan includes offers."""

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="offers")
    title = models.CharField(max_length=80)
    text = models.CharField(max_length=300, blank=True)
    valid_until = models.DateField(help_text="The last day")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["valid_until", "id"]


class BusinessChangeRequest(models.Model):
    """A sensitive edit waiting for the Super Admin. The old value stays public meanwhile."""

    class Field(models.TextChoices):
        NAME = "NAME"
        LOCATION = "LOCATION"
        PHONE = "PHONE"
        OWNERSHIP = "OWNERSHIP"
        IDENTITY = "IDENTITY"

    class Status(models.TextChoices):
        PENDING = "PENDING"
        INFO_REQUESTED = "INFO_REQUESTED"
        APPROVED = "APPROVED"
        REJECTED = "REJECTED"
        CANCELLED = "CANCELLED"

    OPEN = (Status.PENDING, Status.INFO_REQUESTED)

    business = models.ForeignKey(Business, on_delete=models.CASCADE, related_name="change_requests")
    requested_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+"
    )
    field_name = models.CharField(max_length=9, choices=Field)
    old_value = models.JSONField(null=True)
    new_value = models.JSONField()
    status = models.CharField(max_length=14, choices=Status, default=Status.PENDING)
    # From the Super Admin: a question or the reason for a refusal.
    review_note = models.CharField(max_length=500, blank=True)
    # From the owner: the answer to that question.
    owner_note = models.CharField(max_length=1000, blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL, null=True, on_delete=models.PROTECT, related_name="+"
    )
    reviewed_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["business", "field_name"],
                condition=Q(status__in=["PENDING", "INFO_REQUESTED"]),
                name="one_open_request_per_field",
            )
        ]
