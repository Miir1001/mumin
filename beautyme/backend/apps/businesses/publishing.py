"""Decides whether a draft goes public. Nothing else sets PUBLISHED."""

import re
from difflib import SequenceMatcher

from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.measure import D
from django.db import connection, transaction
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify

from apps.administration.models import platform_settings
from apps.locations.models import District
from apps.notifications.service import notify_admin

from .models import Business, BusinessMedia, ModerationFlag
from .text import normalize, to_latin

DISTRICT_RADIUS = D(km=30)
# Remote towns may be this far from the nearest district centre.
REMOTE_RADIUS = D(km=200)
SAME_PLACE = D(m=150)
SAME_NAME = 0.75

# Word beginnings, already normalized. A match is reviewed by a person, not refused.
PROHIBITED = re.compile(
    r"\b(casino|kazino|казино|betting|букмекер|1xbet|escort|эскорт|eskort|porn|порно"
    r"|prostitut|проститу|narkotik|наркотик|марихуан|cocaine|кокаин|viagra|виагр)"
)

def missing_steps(business: Business) -> list[dict]:
    """What still has to be filled in, by onboarding step."""
    location = getattr(business, "location", None)
    media = business.media.all()
    rules = platform_settings()
    gallery = sum(m.kind in (BusinessMedia.Kind.INTERIOR, BusinessMedia.Kind.PORTFOLIO) for m in media)
    checks = [
        ("identity", "category_inactive", business.category.is_active),
        ("identity", "description_short", len(business.description) >= rules["min_description"]),
        ("location", "location_missing", location is not None),
        ("location", "address_missing", location is None or bool(location.address)),
        ("contact", "phone_missing", bool(business.phone)),
        ("services", "service_missing", len(business.services.all()) > 0),
        ("media", "cover_missing", any(m.kind == BusinessMedia.Kind.COVER for m in media)),
        ("media", "photos_missing", gallery >= rules["min_photos"]),
        ("hours", "hours_missing", len(business.working_hours.all()) > 0),
    ]
    return [{"step": step, "code": code} for step, code, passed in checks if not passed]


def outside_city(point, city) -> bool:
    """Further than usual from every district of the city or region, and closer to another one."""
    if city.districts.filter(centre__dwithin=(point, DISTRICT_RADIUS)).exists():
        return False
    nearest = District.objects.filter(centre__dwithin=(point, REMOTE_RADIUS)).annotate(
        gap=Distance("centre", point)
    ).order_by("gap").first()
    return nearest is None or nearest.city_id != city.pk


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
    for employee in business.employees.all():
        texts += [employee.name, employee.specialty]
    for offer in business.offers.all():
        texts += [offer.title, offer.text]
    if match := PROHIBITED.search(normalize(" ".join(texts))):
        found.append((ModerationFlag.Reason.PROHIBITED_CONTENT, f"Contains “{match.group()}”"))
    # What the Super Admin has already looked at and allowed does not come back.
    allowed = set(business.flags.exclude(resolved_at=None).values_list("reason", "details"))
    return [item for item in found if (item[0], item[1][:300]) not in allowed]


def _withhold(business: Business, suspicions: list[tuple[str, str]]) -> None:
    business.publication_status = Business.Status.UNPUBLISHED
    ModerationFlag.objects.bulk_create(
        ModerationFlag(business=business, reason=reason, details=details[:300])
        for reason, details in suspicions
    )
    notify_admin("ADMIN_WITHHELD", business=business.name)


def _one_at_a_time() -> None:
    """So two copies sent together cannot miss each other. Lasts for the transaction."""
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(hashtext('publish-business'))")


def recheck(business: Business) -> None:
    """After an edit: a public listing must still pass the checks it was published under."""
    if hasattr(business, "location"):
        business.refresh_search_text()
    if business.publication_status == Business.Status.PUBLISHED:
        _one_at_a_time()
        if suspicions := _suspicions(business):
            _withhold(business, suspicions)
            business.save()


# Pages under /business/.
RESERVED_SLUGS = (
    "register", "dashboard", "onboarding", "businesses", "change-requests", "settings",
    "subscription", "promotions", "analytics", "payments",
    "appointments", "reviews", "notifications",
)


def _public_slug(business: Business) -> str:
    base = slugify(to_latin(business.name))[:100] or business.category.slug
    taken = Business.objects.exclude(pk=business.pk).filter(slug__startswith=base)
    used = {*taken.values_list("slug", flat=True), *RESERVED_SLUGS}
    number, slug = 1, base
    while slug in used:
        number += 1
        slug = f"{base}-{number}"
    return slug


@transaction.atomic
def publish(business: Business) -> bool:
    """Publishes a complete draft, or withholds it for review. True if it is public."""
    _one_at_a_time()
    suspicions = _suspicions(business)
    business.slug = _public_slug(business)
    if suspicions:
        _withhold(business, suspicions)
        business.save()
        business.refresh_search_text()
    else:
        make_public(business)
    return not suspicions


def make_public(business: Business) -> None:
    """Skips the suspicion checks, so only publish() and the Super Admin may call it."""
    if business.slug.startswith("draft-"):
        business.slug = _public_slug(business)
    business.publication_status = Business.Status.PUBLISHED
    business.published_at = business.published_at or timezone.now()
    business.status_note = ""
    business.save()
    business.refresh_search_text()
