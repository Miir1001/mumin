"""Counting what visitors do. The site sends small batches; only totals are stored."""

import hashlib
import time
from collections import Counter

from django.conf import settings
from django.core.cache import cache
from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone
from rest_framework import serializers
from rest_framework.authentication import BaseAuthentication
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.auth import IpThrottle
from apps.administration.views import valid
from apps.billing.models import AdCampaign, Placement
from apps.businesses.models import Business, BusinessOwner
from apps.public import PublicView

from .models import DailyStat

# The same visitor doing the same thing again within this time counts once.
REPEAT_AFTER = 30 * 60
IMPRESSIONS = (DailyStat.Kind.APPEARANCE, DailyStat.Kind.MAP)


class EventsThrottle(IpThrottle):
    scope = "events"


class Event(serializers.Serializer):
    business = serializers.SlugField(max_length=140)
    kind = serializers.ChoiceField(
        [kind for kind in DailyStat.Kind.values if kind not in DailyStat.FROM_SERVER]
    )
    # The paid position it was seen or opened in, if any.
    placement = serializers.ChoiceField(Placement.choices, required=False, allow_blank=True, default="")


class Batch(serializers.Serializer):
    events = Event(many=True, max_length=100, allow_empty=False)


def _new_to(visitor: str, keys: list[tuple]) -> list[tuple]:
    """Drops what this visitor already did a moment ago. Kept for half an hour, then gone."""
    now = time.time()
    name = f"seen:{visitor}"
    seen = {key: until for key, until in (cache.get(name) or {}).items() if until > now}
    fresh = [key for key in dict.fromkeys(keys) if key not in seen]
    cache.set(name, {**seen, **dict.fromkeys(fresh, now + REPEAT_AFTER)}, REPEAT_AFTER)
    return fresh


def _visitor(request) -> str:
    """A hash that cannot be turned back into an address. It never reaches the statistics."""
    agent = request.headers.get("User-Agent", "")
    text = f"{EventsThrottle().get_ident(request)}|{agent}|{settings.SECRET_KEY}"
    return hashlib.sha256(text.encode()).hexdigest()[:32]


@transaction.atomic
def count(events: list[tuple[int, str, str]]) -> None:
    """Adds (business id, kind, placement) events. Without a placement they go to today's
    totals, with one to the running campaign for that placement."""
    today = timezone.localdate()
    totals = Counter((business, kind) for business, kind, placement in events if not placement)
    with connection.cursor() as cursor:
        cursor.executemany(
            "INSERT INTO analytics_dailystat (business_id, date, kind, count) VALUES (%s, %s, %s, %s) "
            "ON CONFLICT (business_id, date, kind) DO UPDATE "
            "SET count = analytics_dailystat.count + excluded.count",
            [(business, today, kind, number) for (business, kind), number in sorted(totals.items())],
        )
    paid = Counter()
    for business, kind, placement in events:
        if placement and (kind in IMPRESSIONS or kind in DailyStat.OPENS):
            paid[business, placement, "impressions" if kind in IMPRESSIONS else "clicks"] += 1
    for (business, placement, field), number in sorted(paid.items()):
        AdCampaign.objects.running().filter(business=business, placement=placement).update(
            **{field: F(field) + number}
        )


class Known(BaseAuthentication):
    """Only tells who is looking. Without a CSRF check, so it must never allow anything."""

    def authenticate(self, request):
        user = request._request.user
        return (user, None) if user.is_authenticated else None


class Events(PublicView, APIView):
    authentication_classes = [Known]
    throttle_classes = [EventsThrottle]

    def post(self, request):
        events = valid(Batch, request.data).validated_data["events"]
        found = Business.objects.published().filter(slug__in={e["business"] for e in events})
        user = request.user
        if user.is_authenticated:
            if user.role == user.Role.SUPER_ADMIN:
                found = found.none()
            # Owners looking at their own listing are not visitors.
            found = found.exclude(pk__in=BusinessOwner.objects.filter(
                user=user, is_active=True
            ).values("business"))
        ids = dict(found.values_list("slug", "pk"))
        # Someone seen both in a paid position and in a normal one was still seen once.
        keys = [
            (ids[e["business"]], e["kind"], placement)
            for e in events if e["business"] in ids for placement in {"", e["placement"]}
        ]
        if fresh := keys and _new_to(_visitor(request), keys):
            count(fresh)
        return Response(status=204)
