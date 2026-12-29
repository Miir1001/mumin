from django.conf import settings
from django.db import models
from django.db.models import Q


class BusinessReview(models.Model):
    """One per customer and business, and only after a visit the business marked as completed."""

    class Status(models.TextChoices):
        PENDING = "PENDING"  # Waits for the Super Admin
        PUBLISHED = "PUBLISHED"
        HIDDEN = "HIDDEN"  # By the Super Admin. The customer cannot bring it back.
        REMOVED = "REMOVED"  # By the customer

    business = models.ForeignKey("businesses.Business", on_delete=models.CASCADE, related_name="reviews")
    customer = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="reviews")
    # The visit that earned it.
    appointment = models.ForeignKey("appointments.Appointment", on_delete=models.CASCADE, related_name="+")
    rating = models.PositiveSmallIntegerField()
    text = models.CharField(max_length=2000, blank=True)
    status = models.CharField(max_length=9, choices=Status, default=Status.PUBLISHED)
    reply = models.CharField(max_length=1000, blank=True)
    replied_at = models.DateTimeField(null=True)
    review_note = models.CharField(max_length=300, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["business", "status", "-created_at"])]
        constraints = [
            models.UniqueConstraint(fields=["business", "customer"], name="one_review_per_customer"),
            models.CheckConstraint(condition=Q(rating__range=(1, 5)), name="review_rating_between_1_and_5"),
        ]

    def __str__(self) -> str:
        return f"{self.business}: {self.rating}"


class Report(models.Model):
    """A complaint about a business or about a review."""

    class Reason(models.TextChoices):
        WRONG_INFO = "WRONG_INFO"
        FAKE = "FAKE"
        OFFENSIVE = "OFFENSIVE"
        BAD_EXPERIENCE = "BAD_EXPERIENCE"
        OTHER = "OTHER"

    class Status(models.TextChoices):
        OPEN = "OPEN"
        RESOLVED = "RESOLVED"
        DISMISSED = "DISMISSED"

    reporter = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    business = models.ForeignKey("businesses.Business", on_delete=models.CASCADE, related_name="reports")
    # Null when the business itself is meant.
    review = models.ForeignKey(BusinessReview, null=True, on_delete=models.CASCADE, related_name="reports")
    reason = models.CharField(max_length=14, choices=Reason)
    text = models.CharField(max_length=1000, blank=True)
    status = models.CharField(max_length=9, choices=Status, default=Status.OPEN)
    note = models.CharField(max_length=500, blank=True)
    decided_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        constraints = [
            models.UniqueConstraint(
                fields=["reporter", "business", "review"], condition=Q(status="OPEN"),
                nulls_distinct=False, name="one_open_report_per_person",
            )
        ]

    def __str__(self) -> str:
        return f"{self.business}: {self.reason}"
