"""Which times are free. The booking itself asks the same function, under a lock."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import date, datetime, time, timedelta

from django.utils import timezone

from apps.administration.models import platform_settings
from apps.businesses.models import Business, BusinessEmployee
from apps.services.models import BusinessService

from .models import Appointment


@dataclass
class Week:
    """Opening minutes by weekday: (opens, closes, break start, break end)."""

    days: dict[int, tuple]

    @classmethod
    def of(cls, rows) -> "Week":
        names = ("opens_at", "closes_at", "break_start", "break_end")
        return cls({row["weekday"]: tuple(row.get(name) for name in names) for row in rows})


def able(business: Business, service: BusinessService) -> list[BusinessEmployee]:
    """Who does this service. Someone without assigned services does all of them."""
    team = business.employees.prefetch_related("services")
    return [e for e in team if not (own := {s.pk for s in e.services.all()}) or service.pk in own]


def _starts(week: Week, day: date, minutes: int) -> list[datetime]:
    """Every start on this working day after which the service still fits."""
    if day.weekday() not in week.days:
        return []
    opens, closes, break_start, break_end = week.days[day.weekday()]
    midnight = timezone.make_aware(datetime.combine(day, time.min))
    step = 15 if minutes <= 15 else 30
    return [
        midnight + timedelta(minutes=start)
        for start in range(opens, closes - minutes + 1, step)
        if break_start is None or start + minutes <= break_start or start >= break_end
    ]


def free_times(
    business: Business, service: BusinessService, employee: BusinessEmployee | None = None,
) -> dict[datetime, list[BusinessEmployee | None]]:
    """Start times and who is free then. [None] means the business as a whole."""
    rules, now = platform_settings(), timezone.now()
    earliest = now + timedelta(hours=rules["booking_notice"])
    today = timezone.localdate()
    last = today + timedelta(days=rules["booking_window"])

    team = able(business, service)
    everyone: list[BusinessEmployee | None] = [*team] or [None]
    if employee is not None:
        everyone = [e for e in team if e.pk == employee.pk]

    # Busy spans by employee. Under None: what takes the time of the whole business.
    busy = defaultdict(list)
    for row in business.appointments.filter(
        status__in=Appointment.OPEN, ends_at__gt=now
    ).values_list("resource", "employee", "starts_at", "ends_at"):
        resource, owner, *span = row
        busy[owner if resource.startswith("e") else None].append(span)
    for owner, *span in business.booking_blocks.filter(ends_at__gt=now).values_list(
        "employee", "starts_at", "ends_at"
    ):
        busy[owner].append(span)
    if everyone == [None]:
        # Without a specialist the visit takes the whole business, so nobody else may be busy.
        busy[None] = [span for spans in busy.values() for span in spans]

    shared = Week.of(business.working_hours.values())
    length = timedelta(minutes=service.duration_minutes)
    found: dict[datetime, list] = defaultdict(list)
    for person in everyone:
        week = Week.of(person.working_hours) if person and person.working_hours is not None else shared
        taken = busy[None] + (busy[person.pk] if person else [])
        # Yesterday's hours may run past midnight.
        for offset in range(-1, (last - today).days + 1):
            for start in _starts(week, today + timedelta(days=offset), service.duration_minutes):
                if start >= earliest and timezone.localdate(start) <= last and not any(
                    start < ends and begins < start + length for begins, ends in taken
                ):
                    found[start].append(person)
    return dict(sorted(found.items()))
