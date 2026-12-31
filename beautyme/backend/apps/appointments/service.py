"""Making and changing appointments. Every change locks the business first."""

from datetime import datetime, timedelta

from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.exceptions import APIException

from apps.accounts.models import User
from apps.administration.models import platform_settings
from apps.analytics.models import DailyStat
from apps.analytics.tracking import count
from apps.businesses.models import Business
from apps.notifications.service import notify, notify_managers

from .availability import free_times
from .models import Appointment

Status = Appointment.Status
MAX_OPEN = 5


class BookingConflict(APIException):
    """Codes: slot_taken, own_business, too_many_bookings, bookings_closed, wrong_status,
    not_started, too_late_to_cancel."""

    status_code = 409
    default_code = "wrong_status"


def _facts(appointment: Appointment) -> dict:
    return {"service": appointment.service_names, "when": appointment.starts_at.isoformat()}


def is_open_for_booking(business: Business) -> bool:
    """Sample listings are fictional, so nobody would answer."""
    is_public = business.publication_status == Business.Status.PUBLISHED
    return business.accepts_bookings and is_public and not business.is_sample


@transaction.atomic
def book(user, business_pk: int, service_pk: int, employee_pk: int | None, starts_at: datetime,
         name: str, note: str) -> Appointment:
    business = Business.objects.select_for_update().get(pk=business_pk)
    if not is_open_for_booking(business):
        raise BookingConflict(code="bookings_closed")
    if business.owners.filter(user=user, is_active=True).exists():
        raise BookingConflict(code="own_business")
    # Also stops one person from holding every free hour in town. The account is locked so that
    # requests sent together to different businesses are counted together.
    User.objects.select_for_update().get(pk=user.pk)
    if user.appointments.filter(status__in=Appointment.OPEN, ends_at__gt=timezone.now()).count() >= MAX_OPEN:
        raise BookingConflict(code="too_many_bookings")
    # Gone, or never there: either way the visitor has to choose again.
    service = business.services.filter(pk=service_pk).first()
    employee = business.employees.filter(pk=employee_pk).first() if employee_pk else None
    if service is None or (employee_pk and employee is None):
        raise BookingConflict(code="slot_taken")
    free = free_times(business, service, employee).get(starts_at)
    if not free:
        raise BookingConflict(code="slot_taken")
    person = min(free, key=lambda e: _load(e, starts_at)) if free != [None] else None
    try:
        with transaction.atomic():
            appointment = Appointment.objects.create(
                business=business, customer=user, customer_name=name, note=note, service=service,
                service_names=service.names, price=service.price, employee=person,
                employee_name=person.name if person else "",
                resource=f"e{person.pk}" if person else f"b{business.pk}",
                starts_at=starts_at, ends_at=starts_at + timedelta(minutes=service.duration_minutes),
            )
    except IntegrityError as error:
        raise BookingConflict(code="slot_taken") from error
    count([(business.pk, DailyStat.Kind.BOOKING, "")])
    notify_managers(business, "BOOKING_REQUESTED", customer=name, **_facts(appointment))
    return appointment


def _load(employee, starts_at: datetime) -> int:
    """Shares visits out when the customer has no preference."""
    day = timezone.localdate(starts_at)
    return employee.appointments.filter(status__in=Appointment.OPEN, starts_at__date=day).count()


def lock_appointment(pk: int) -> Appointment:
    business = Appointment.objects.values_list("business_id", flat=True).get(pk=pk)
    Business.objects.select_for_update().get(pk=business)
    return Appointment.objects.select_related("business", "customer").get(pk=pk)


# action: (allowed before, status after, message to the customer)
ACTIONS = {
    "confirm": ((Status.PENDING,), Status.CONFIRMED, "BOOKING_CONFIRMED"),
    "decline": ((Status.PENDING,), Status.DECLINED, "BOOKING_DECLINED"),
    "cancel": ((Status.CONFIRMED,), Status.CANCELLED, "BOOKING_CANCELLED"),
    "complete": ((Status.CONFIRMED, Status.NO_SHOW), Status.COMPLETED, "REVIEW_INVITED"),
    "no_show": ((Status.CONFIRMED,), Status.NO_SHOW, None),
}


@transaction.atomic
def decide(appointment_pk: int, action: str, reason: str = "") -> Appointment:
    """What the business may do. The caller has checked that it is theirs."""
    appointment = lock_appointment(appointment_pk)
    before, after, message = ACTIONS[action]
    now = timezone.now()
    if appointment.status not in before or (action == "confirm" and appointment.starts_at <= now):
        raise BookingConflict(code="wrong_status")
    # A visit cannot have happened yet, and a review depends on it.
    if action in ("complete", "no_show") and appointment.starts_at > now:
        raise BookingConflict(code="not_started")
    appointment.status, appointment.reason = after, reason
    appointment.save(update_fields=["status", "reason", "updated_at"])
    if message:
        notify([appointment.customer], message, business=appointment.business.name, note=reason,
               key=f"review:{appointment.pk}" if action == "complete" else None, **_facts(appointment))
    return appointment


def cancel_until(appointment: Appointment) -> datetime | None:
    """Until when the customer may cancel. A request nobody confirmed: until it starts."""
    if appointment.status not in Appointment.OPEN:
        return None
    hours = platform_settings()["booking_cancel"] if appointment.status == Status.CONFIRMED else 0
    return appointment.starts_at - timedelta(hours=hours)


@transaction.atomic
def withdraw(appointment_pk: int) -> Appointment:
    """The customer cancels."""
    appointment = lock_appointment(appointment_pk)
    until = cancel_until(appointment)
    if until is None:
        raise BookingConflict(code="wrong_status")
    if timezone.now() >= until:
        raise BookingConflict(code="too_late_to_cancel")
    appointment.status, appointment.cancelled_by_customer = Status.CANCELLED, True
    appointment.save(update_fields=["status", "cancelled_by_customer", "updated_at"])
    notify_managers(appointment.business, "BOOKING_WITHDRAWN", customer=appointment.customer_name,
                    **_facts(appointment))
    return appointment


# --- Regular work


def close_unanswered() -> None:
    """A request that nobody answered before its time is over, and the customer should know."""
    late = Appointment.objects.filter(status=Status.PENDING, starts_at__lte=timezone.now())
    for pk in late.values_list("pk", flat=True):
        with transaction.atomic():
            appointment = lock_appointment(pk)
            if appointment.status != Status.PENDING:
                continue
            appointment.status = Status.DECLINED
            appointment.save(update_fields=["status", "updated_at"])
            notify([appointment.customer], "BOOKING_UNANSWERED", business=appointment.business.name,
                   **_facts(appointment))


def complete_past() -> None:
    """A confirmed visit counts as completed a day later unless the business said otherwise.
    Without this a business could prevent every review by never answering."""
    past = Appointment.objects.filter(
        status=Status.CONFIRMED, ends_at__lte=timezone.now() - timedelta(days=1)
    )
    for pk in past.values_list("pk", flat=True):
        try:
            decide(pk, "complete")
        except BookingConflict:
            pass  # Decided a moment ago.


def remind() -> None:
    """The day before. Not for visits confirmed at the last moment."""
    now = timezone.now()
    soon = Appointment.objects.filter(
        status=Status.CONFIRMED, starts_at__range=(now + timedelta(hours=3), now + timedelta(hours=24)),
    ).select_related("business", "customer")
    for appointment in soon:
        with transaction.atomic():
            notify([appointment.customer], "BOOKING_REMINDER", key=f"reminder:{appointment.pk}",
                   business=appointment.business.name, **_facts(appointment))
