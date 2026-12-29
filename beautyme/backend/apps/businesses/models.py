import uuid

from django.conf import settings
from django.contrib.gis.db import models
from django.contrib.postgres.indexes import GinIndex, OpClass
from django.db.models import F, Q
from django.utils import timezone

from .text import normalize, to_latin


def image_path(media, filename: str) -> str:
    """A random name: the uploaded one is never used."""
    return f"businesses/{media.business_id}/{uuid.uuid4().hex}.webp"


class BusinessQuerySet(models.QuerySet):
    def published(self):
        return self.filter(publication_status=Business.Status.PUBLISHED)

    def managed_by(self, user):
        """Businesses this account may manage. Every owner endpoint starts here."""
        return self.filter(
            owners__user=user, owners__is_active=True
        ).exclude(publication_status=Business.Status.DELETED)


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

    # Contact details shown to the public.
    phone = models.CharField(max_length=13, blank=True, help_text="+998XXXXXXXXX")
    telegram = models.CharField(max_length=32, blank=True, help_text="Username without @")
    instagram = models.CharField(max_length=30, blank=True, help_text="Username without @")
    website = models.URLField(blank=True)

    # Copied from the COVER photo so lists need no extra query.
    cover_url = models.CharField(max_length=300, blank=True)

    # Written only by the reviews app once it exists.
    rating_average = models.DecimalField(max_digits=2, decimal_places=1, null=True, blank=True)
    review_count = models.PositiveIntegerField(default=0)

    # Paid placement ends here. Milestone 5 sets it from verified payments.
    sponsored_until = models.DateTimeField(null=True, blank=True)

    # Fictional record from the seed command.
    is_sample = models.BooleanField(default=False)

    search_text = models.TextField(blank=True, editable=False)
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

    @property
    def is_sponsored(self) -> bool:
        return self.sponsored_until is not None and self.sponsored_until > timezone.now()

    def refresh_search_text(self) -> None:
        """Call after the name, category, location or services change."""
        location = self.location
        parts = [self.name, to_latin(self.name), self.category.keywords, *self.category.names.values(),
                 *location.district.names.values(), location.address]
        for service in self.services.all():
            parts.extend(service.names.values())
        self.search_text = normalize(" ".join(dict.fromkeys(parts)))
        self.save(update_fields=["search_text", "updated_at"])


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
