"""Who may review what, and what that does to the rating."""

from datetime import timedelta
from decimal import ROUND_HALF_UP, Decimal

from django.db import transaction
from django.db.models import Avg, BooleanField, Case, Count, Exists, OuterRef, Q, Value, When
from django.utils import timezone
from rest_framework.exceptions import APIException

from apps.administration.models import platform_settings
from apps.appointments.models import Appointment
from apps.businesses.models import Business
from apps.businesses.publishing import PROHIBITED
from apps.businesses.text import normalize
from apps.notifications.service import notify_admin, notify_managers

from .models import BusinessReview

Status = BusinessReview.Status


class ReviewConflict(APIException):
    """Codes: not_reviewable, already_reviewed, review_hidden, already_decided, already_reported,
    own_business, wrong_status."""

    status_code = 409
    default_code = "not_reviewable"


def reviewable(user):
    """Annotation for appointments: may this customer write a review about it now?"""
    since = timezone.now() - timedelta(days=platform_settings()["review_window"])
    written = BusinessReview.objects.filter(
        customer=user, business=OuterRef("business")
    ).exclude(status=Status.REMOVED)
    recent = Q(status=Appointment.Status.COMPLETED, starts_at__gte=since)
    return Case(
        When(recent & ~Q(Exists(written)), then=Value(True)),
        default=Value(False), output_field=BooleanField(),
    )


def refresh_rating(business: Business) -> None:
    """The only writer of the rating. `business` must be locked. Payment plays no part."""
    found = business.reviews.filter(status=Status.PUBLISHED).aggregate(mean=Avg("rating"), number=Count("pk"))
    mean = found["mean"]
    business.rating_average = mean and Decimal(mean).quantize(Decimal("0.1"), ROUND_HALF_UP)
    business.review_count = found["number"]
    business.save(update_fields=["rating_average", "review_count"])


def is_prohibited(text: str) -> bool:
    return bool(PROHIBITED.search(normalize(text)))


@transaction.atomic
def write_review(
    user, business_pk: int, rating: int, text: str, appointment_pk: int | None = None,
) -> BusinessReview:
    """A new review for a finished visit, or a new version of the one this customer has."""
    business = Business.objects.select_for_update().get(pk=business_pk)
    if business.owners.filter(user=user, is_active=True).exists():
        raise ReviewConflict(code="own_business")
    review = business.reviews.filter(customer=user).first()
    if review and review.status == Status.HIDDEN:
        raise ReviewConflict(code="review_hidden")
    is_new = review is None or review.status == Status.REMOVED
    if appointment_pk is not None:
        if not is_new:
            raise ReviewConflict(code="already_reviewed")
        if not user.appointments.annotate(can=reviewable(user)).filter(
            pk=appointment_pk, business=business, can=True
        ).exists():
            raise ReviewConflict()
        review = review or BusinessReview(business=business, customer=user)
        review.appointment_id = appointment_pk
        # The old answer was to other words.
        review.reply, review.replied_at, review.created_at = "", None, timezone.now()
    elif is_new:
        raise ReviewConflict()
    review.rating, review.text = rating, text
    held = platform_settings()["reviews_checked_first"] or is_prohibited(text)
    review.status = Status.PENDING if held else Status.PUBLISHED
    review.save()
    refresh_rating(business)
    if held:
        notify_admin("ADMIN_REVIEW", business=business.name)
    elif is_new:
        notify_managers(business, "REVIEW_RECEIVED", rating=rating)
    return review
