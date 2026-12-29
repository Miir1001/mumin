from django.conf import settings
from django.contrib.postgres.constraints import ExclusionConstraint
from django.contrib.postgres.fields import DateTimeRangeField, RangeOperators
from django.db import models
from django.db.models import F, Func, Q


class TsTzRange(Func):
    function = "TSTZRANGE"
    output_field = DateTimeRangeField()


class Appointment(models.Model):
    """A visit at a fixed time. The service and price are copied: later edits do not change it."""

    class Status(models.TextChoices):
        PENDING = "PENDING"
        CONFIRMED = "CONFIRMED"
        DECLINED = "DECLINED"
        CANCELLED = "CANCELLED"
        COMPLETED = "COMPLETED"
        NO_SHOW = "NO_SHOW"

    # These hold their time.
    OPEN = (Status.PENDING, Status.CONFIRMED)

    business = models.ForeignKey("businesses.Business", on_delete=models.CASCADE, related_name="appointments")
    customer = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="appointments"
    )
    customer_name = models.CharField(max_length=120)
    note = models.CharField(max_length=300, blank=True)

    service = models.ForeignKey(
        "services.BusinessService", null=True, on_delete=models.SET_NULL, related_name="+"
    )
    service_names = models.JSONField()
    price = models.PositiveIntegerField(help_text="UZS")
    employee = models.ForeignKey(
        "businesses.BusinessEmployee", null=True, on_delete=models.SET_NULL, related_name="appointments"
    )
    employee_name = models.CharField(max_length=120, blank=True)
    # Whose time it takes: "e<employee>", or "b<business>" where nobody is listed for the service.
    resource = models.CharField(max_length=24)

    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    status = models.CharField(max_length=9, choices=Status, default=Status.PENDING)
    # From the business: why it was declined or cancelled.
    reason = models.CharField(max_length=300, blank=True)
    cancelled_by_customer = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["starts_at", "id"]
        indexes = [
            models.Index(fields=["business", "starts_at"]),
            models.Index(fields=["customer", "starts_at"]),
        ]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gt=F("starts_at")), name="appointment_ends_after_start"
            ),
            # The last word on double bookings, whatever the code above it does.
            ExclusionConstraint(
                name="no_overlapping_appointments",
                expressions=[
                    ("resource", RangeOperators.EQUAL),
                    (TsTzRange("starts_at", "ends_at"), RangeOperators.OVERLAPS),
                ],
                condition=Q(status__in=["PENDING", "CONFIRMED"]),
            ),
        ]


class BookingBlock(models.Model):
    """Time that cannot be booked: a holiday, a walk-in, a day off."""

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="booking_blocks"
    )
    # Null closes the whole business.
    employee = models.ForeignKey(
        "businesses.BusinessEmployee", null=True, blank=True, on_delete=models.CASCADE, related_name="+"
    )
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    note = models.CharField(max_length=120, blank=True)

    class Meta:
        ordering = ["starts_at", "id"]
        constraints = [
            models.CheckConstraint(condition=Q(ends_at__gt=F("starts_at")), name="block_ends_after_start")
        ]
