"""Decides whether a draft goes public. Nothing else sets PUBLISHED."""

import re
from difflib import SequenceMatcher

from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.measure import D
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify

from apps.locations.models import City

from .models import Business, BusinessMedia, ModerationFlag
from .text import normalize, to_latin

CITY_RADIUS = D(km=30)
SAME_PLACE = D(m=150)
SAME_NAME = 0.75
MIN_DESCRIPTION = 20

# Word beginnings, already normalized. A match is reviewed by a person, not refused.
PROHIBITED = re.compile(
    r"\b(casino|kazino|казино|betting|букмекер|1xbet|escort|эскорт|eskort|porn|порно"
    r"|prostitut|проститу|narkotik|наркотик|марихуан|cocaine|кокаин|viagra|виагр)"
)

def missing_steps(business: Business) -> list[dict]:
    """What still has to be filled in, by onboarding step."""
    location = getattr(business, "location", None)
    media = business.media.all()
    checks = [
        ("identity", "category_inactive", business.category.is_active),
        ("identity", "description_short", len(business.description) >= MIN_DESCRIPTION),
        ("location", "location_missing", location is not None),
        ("location", "address_missing", location is None or bool(location.address)),
        ("contact", "phone_missing", bool(business.phone)),
        ("services", "service_missing", len(business.services.all()) > 0),
        ("media", "cover_missing", any(m.kind == BusinessMedia.Kind.COVER for m in media)),
        ("hours", "hours_missing", len(business.working_hours.all()) > 0),
    ]
    return [{"step": step, "code": code} for step, code, passed in checks if not passed]


def outside_city(point, city) -> bool:
    return not City.objects.filter(pk=city.pk, centre__dwithin=(point, CITY_RADIUS)).exists()


def _suspicions(business: Business) -> list[tuple[str, str]]:
    found = []
    others = Business.objects.exclude(pk=business.pk).exclude(
        publication_status__in=[Business.Status.DRAFT, Business.Status.DELETED]
    )
    managers = business.owners.filter(is_active=True).values("user")
    nearby = Q(location__point__dwithin=(business.location.point, SAME_PLACE))
    # An owner's own branches may share a name and a phone.
    same_phone = Q(phone=business.phone) & ~Q(owners__user__in=managers)
    name = normalize(business.name)
    for other in others.filter(nearby | same_phone).distinct().annotate(
        gap=Distance("location__point", business.location.point)
    ).order_by("gap")[:50]:
        likeness = SequenceMatcher(None, name, normalize(other.name)).ratio()
        if likeness >= SAME_NAME:
            found.append((ModerationFlag.Reason.DUPLICATE,
                          f"Like #{other.pk} {other.name}, {other.gap.m:.0f} m away"))
            break

    copied = BusinessMedia.objects.filter(
        checksum__in=business.media.values("checksum")
    ).exclude(business=business).exclude(
        business__owners__user__in=managers
    ).exclude(business__publication_status=Business.Status.DELETED).first()
    if copied:
        found.append((ModerationFlag.Reason.COPIED_PHOTO, f"Same photo as #{copied.business_id}"))

    texts = [business.name, business.description]
    for service in business.services.all():
        texts += [service.name_uz, service.name_ru, service.name_en, service.description]
    if match := PROHIBITED.search(normalize(" ".join(texts))):
        found.append((ModerationFlag.Reason.PROHIBITED_CONTENT, f"Contains “{match.group()}”"))
    return found


def _public_slug(business: Business) -> str:
    base = slugify(to_latin(business.name))[:100] or business.category.slug
    # "register" and "dashboard" are pages under /business/.
    taken = Business.objects.exclude(pk=business.pk).filter(slug__startswith=base)
    used = {*taken.values_list("slug", flat=True), "register", "dashboard", "onboarding"}
    number, slug = 1, base
    while slug in used:
        number += 1
        slug = f"{base}-{number}"
    return slug


@transaction.atomic
def publish(business: Business) -> bool:
    """Publishes a complete draft, or withholds it for review. True if it is public."""
    with connection.cursor() as cursor:
        # One at a time, so two copies sent together cannot miss each other.
        cursor.execute("SELECT pg_advisory_xact_lock(hashtext('publish-business'))")
    suspicions = _suspicions(business)
    business.slug = _public_slug(business)
    if suspicions:
        business.publication_status = Business.Status.UNPUBLISHED
        ModerationFlag.objects.bulk_create(
            ModerationFlag(business=business, reason=reason, details=details[:300])
            for reason, details in suspicions
        )
    else:
        business.publication_status = Business.Status.PUBLISHED
        business.published_at = timezone.now()
    business.save()
    business.refresh_search_text()
    return not suspicions
