"""Figures for owners and for the Super Admin. All of them come from stored events and payments."""

from datetime import date, timedelta

from django.db.models import Count, DecimalField, Exists, OuterRef, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from apps.accounts.models import User
from apps.appointments.models import Appointment
from apps.billing.models import BusinessSubscription, Payment
from apps.billing.placements import plan_of
from apps.businesses.models import Business

from .models import DailyStat

Kind = DailyStat.Kind
# How long a range is, and how its bars are grouped.
RANGES = {7: "day", 30: "day", 90: "week", 365: "month"}
FREE_RANGE = 30
# Below this many others, an average could reveal a single competitor.
MIN_PEERS = 5


def _totals(rows) -> dict[str, int]:
    found = dict(rows.order_by().values_list("kind").annotate(Sum("count")))
    totals = {kind.lower(): found.get(kind, 0) for kind in Kind.values}
    totals["opens"] = sum(found.get(kind, 0) for kind in DailyStat.OPENS)
    totals["contacts"] = sum(found.get(kind, 0) for kind in DailyStat.CONTACTS)
    return totals


def _bucket(day: date, unit: str) -> date:
    if unit == "week":
        return day - timedelta(days=day.weekday())
    return day.replace(day=1) if unit == "month" else day


def _series(rows, start: date, end: date, unit: str) -> list[dict]:
    """One entry per bucket, also for those where nothing happened."""
    names = ("views", "seen", "contacts")
    buckets: dict[date, dict] = {}
    day = start
    while day <= end:
        buckets.setdefault(_bucket(day, unit), dict.fromkeys(names, 0))
        day += timedelta(days=1)
    for day, kind, number in rows.values_list("date", "kind", "count"):
        if kind in DailyStat.FROM_SERVER:
            continue
        name = "views" if kind in DailyStat.OPENS else "contacts" if kind in DailyStat.CONTACTS else "seen"
        buckets[_bucket(day, unit)][name] += number
    return [{"date": day, **numbers} for day, numbers in buckets.items()]


def business_report(business: Business, days: int) -> dict:
    plan = plan_of(business)
    if not plan.advanced_analytics or days not in RANGES:
        days = FREE_RANGE
    end = timezone.localdate()
    start = end - timedelta(days=days - 1)
    rows = business.daily_stats.filter(date__range=(start, end))
    report = {
        "days": days, "start": start, "end": end, "plan": plan.code,
        "advanced": plan.advanced_analytics, "insights": plan.insights,
        "totals": _totals(rows), "previous": None, "series": None, "unit": RANGES[days], "peers": None,
    }
    if plan.advanced_analytics:
        before = (start - timedelta(days=days), start - timedelta(days=1))
        # Only compared with a time the listing was already public.
        if business.published_at and timezone.localdate(business.published_at) <= before[0]:
            report["previous"] = _totals(business.daily_stats.filter(date__range=before))
        report["series"] = _series(rows, start, end, RANGES[days])
    if plan.insights:
        report["peers"] = _peers(business, start, end)
    return report


def _peers(business: Business, start: date, end: date) -> dict | None:
    """Averages over other real businesses of the same category."""
    peers = Business.objects.published().filter(
        category=business.category_id, is_sample=False
    ).exclude(pk=business.pk)
    number = peers.count()
    if number < MIN_PEERS:
        return None
    totals = _totals(DailyStat.objects.filter(business__in=peers.values("pk"), date__range=(start, end)))
    seen = totals["appearance"] + totals["map"]
    return {"businesses": number, "seen": round(seen / number), "opens": round(totals["opens"] / number),
            "contacts": round(totals["contacts"] / number)}


def owner_summary(businesses) -> dict:
    """The last 30 days over everything an owner manages."""
    start = timezone.localdate() - timedelta(days=FREE_RANGE - 1)
    return _totals(DailyStat.objects.filter(business__in=businesses.values("pk"), date__gte=start))


# --- For the Super Admin. Sample businesses and test payments are left out of everything.


def _paid():
    return Payment.objects.filter(status=Payment.Status.PAID, business__is_sample=False).exclude(
        provider=Payment.Provider.TEST
    )


def income(since) -> dict:
    split = _paid().filter(paid_at__gte=since).aggregate(
        subscriptions=Sum("amount", filter=Q(campaign=None), default=0),
        ads=Sum("amount", filter=Q(plan=None), default=0),
    )
    active = BusinessSubscription.objects.running().filter(payment__in=_paid().values("pk"))
    daily = active.aggregate(
        total=Sum("daily_price", default=0, output_field=DecimalField(max_digits=16, decimal_places=4))
    )["total"]
    return {**split, "active_subscriptions": active.count(), "monthly_recurring": round(daily * 30)}


def _by_month(rows, field: str, value) -> dict:
    return dict(rows.annotate(month=TruncMonth(field)).order_by().values_list("month").annotate(value))


def platform_report(days: int) -> dict:
    today = timezone.localdate()
    since = timezone.now() - timedelta(days=days)
    real = Business.objects.filter(is_sample=False).exclude(publication_status=Business.Status.DELETED)
    paying = BusinessSubscription.objects.running().filter(business=OuterRef("pk"))
    businesses = real.aggregate(
        total=Count("pk"), active=Count("pk", filter=Q(publication_status="PUBLISHED")),
        new=Count("pk", filter=Q(created_at__gte=since)), paid=Count("pk", filter=Exists(paying)),
    )
    businesses["free"] = businesses["total"] - businesses["paid"]
    users = User.objects.filter(created_at__gte=since)

    stats = DailyStat.objects.filter(date__gt=today - timedelta(days=days), business__is_sample=False)
    opens = Sum("count", filter=Q(kind__in=DailyStat.OPENS), default=0)
    contacts = Sum("count", filter=Q(kind__in=DailyStat.CONTACTS), default=0)

    def table(place: str, listed: str) -> list[dict]:
        """Rows by category or district, with those that have listings but no visits."""
        names = [f"{place}__name_{language}" for language in ("uz", "ru", "en")]
        found = {}
        for pk, uz, ru, en, number in real.filter(publication_status="PUBLISHED").exclude(
            **{listed: None}
        ).order_by().values_list(listed, *names).annotate(Count("pk")):
            found[pk] = {"names": {"uz": uz, "ru": ru or uz, "en": en or uz}, "businesses": number,
                         "opens": 0, "contacts": 0}
        for pk, seen, used in stats.values_list(f"business__{listed}").annotate(o=opens, c=contacts):
            if pk in found:
                found[pk].update(opens=seen, contacts=used)
        return sorted(found.values(), key=lambda row: (-row["opens"], -row["businesses"]))

    # The current month and the eleven before it.
    this_month = today.year * 12 + today.month - 1
    starts = [date(index // 12, index % 12 + 1, 1) for index in range(this_month - 11, this_month + 1)]
    subscriptions = _by_month(_paid().filter(campaign=None), "paid_at", Sum("amount"))
    ads = _by_month(_paid().filter(plan=None), "paid_at", Sum("amount"))
    # Requests for real businesses, whatever became of them.
    visits = Appointment.objects.filter(business__is_sample=False)
    booked = _by_month(visits, "created_at", Count("pk"))
    new = _by_month(real, "created_at", Count("pk"))

    def at(values: dict, month: date) -> int:
        return next((number for moment, number in values.items() if timezone.localdate(moment) == month), 0)

    return {
        "days": days, "businesses": businesses, "income": income(since),
        "users": {
            "customers": users.filter(role=User.Role.CUSTOMER).count(),
            "owners": users.filter(role=User.Role.BUSINESS_OWNER).count(),
        },
        "bookings": visits.filter(created_at__gte=since).count(),
        "months": [
            {"month": month, "subscriptions": at(subscriptions, month), "ads": at(ads, month),
             "new_businesses": at(new, month), "bookings": at(booked, month)}
            for month in starts
        ],
        "categories": table("category", "category"),
        "districts": table("location__district", "location__district"),
    }
