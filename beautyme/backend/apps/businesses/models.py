from django.contrib.gis.db import models
from django.contrib.postgres.indexes import GinIndex, OpClass
from django.db.models import F, Q
from django.utils import timezone

from .text import normalize


class BusinessQuerySet(models.QuerySet):
    def published(self):
        return self.filter(publication_status=Business.Status.PUBLISHED)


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
        parts = [self.name, self.category.keywords, *self.category.names.values(),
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

    class Meta:
        ordering = ["weekday"]
        constraints = [
            models.UniqueConstraint(fields=["business", "weekday"], name="one_row_per_weekday"),
            models.CheckConstraint(condition=Q(weekday__lte=6), name="weekday_between_0_and_6"),
            models.CheckConstraint(
                condition=Q(opens_at__lt=1440, closes_at__gt=F("opens_at"), closes_at__lte=2880),
                name="hours_in_order",
            ),
        ]
