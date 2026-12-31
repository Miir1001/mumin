"""Public read queries. Only published businesses ever leave this module."""

from django.contrib.gis.db.models.functions import Distance
from django.contrib.gis.geos import Point, Polygon
from django.contrib.gis.measure import D
from django.contrib.postgres.search import TrigramWordSimilarity
from django.db.models import (
    BooleanField,
    Exists,
    ExpressionWrapper,
    F,
    FloatField,
    Min,
    OuterRef,
    Q,
    Value,
)
from django.db.models.functions import Coalesce
from django.utils import timezone

from apps.billing.models import Placement
from apps.billing.placements import with_placements
from apps.categories.models import BusinessCategory
from apps.locations.models import District
from apps.services.models import BusinessService

from .models import Business, BusinessWorkingHour
from .query import ParsedQuery, parse_query
from .text import normalize, to_latin

# Low enough to forgive a typo, high enough that nonsense finds nothing.
_TYPO_SIMILARITY = 0.55

# A rating is trusted in proportion to its review count: one 5.0 review should
# not outrank 200 reviews at 4.8.
_PRIOR_RATING = 4.0
_PRIOR_REVIEWS = 20

# Someone this close to a district of the city or region wants distances from where they are.
# Wide, because desert towns are far from the main town of their district.
_LOCAL = D(km=90)


def _open_at(weekday: int, minutes: int) -> Q:
    on_break = Q(break_start__isnull=False, break_start__lte=minutes, break_end__gt=minutes)
    return Q(weekday=weekday, opens_at__lte=minutes, closes_at__gt=minutes) & ~on_break


def _open_filter(mode: str) -> Exists:
    now = timezone.localtime()
    minutes = now.hour * 60 + now.minute
    today = Q(weekday=now.weekday())
    if mode == "now":
        # Late closers: yesterday's hours may run past midnight.
        today = _open_at(now.weekday(), minutes) | _open_at((now.weekday() - 1) % 7, minutes + 1440)
    return Exists(BusinessWorkingHour.objects.filter(today, business=OuterRef("pk")))


def _named_service(words: list[str]) -> Q:
    """Narrows a price limit to the service named in the search, if one was."""
    known = [w for w in words if BusinessService.objects.filter(search_text__contains=w).exists()]
    if not known:
        return Q()
    # Prefer the phrase: "soch olish" (haircut) must not match "sochiq ... olish".
    phrase = Q(search_text__contains=" ".join(known))
    if BusinessService.objects.filter(phrase).exists():
        return phrase
    every_word = Q()
    for word in known:
        every_word &= Q(search_text__contains=word)
    return every_word


def _is_service(phrase: str) -> bool:
    """Calling a business "Manicure" must not put it above everyone who offers one."""
    categories = BusinessCategory.objects.all()
    return (
        any(phrase in normalize(name) for c in categories for name in c.names.values())
        or BusinessService.objects.filter(search_text__contains=phrase).exists()
    )


def suggest_names(raw: str, city: str | None, limit: int = 10) -> list[Business]:
    """Businesses whose name matches what has been typed so far, in either alphabet."""
    key = to_latin(raw)
    if len(key) < 2:
        return []
    return list(
        Business.objects.published()
        .filter(category__is_active=True, location__district__city__is_active=True)
        .annotate(
            similarity=TrigramWordSimilarity(key, "name_key"),
            is_here=ExpressionWrapper(Q(location__district__city__slug=city), output_field=BooleanField()),
            is_start=ExpressionWrapper(
                Q(name_key__startswith=key) | Q(name_key__contains=f" {key}"), output_field=BooleanField()
            ),
        )
        .filter(Q(name_key__contains=key) | Q(similarity__gte=_TYPO_SIMILARITY))
        .select_related("category", "location__district__city")
        .order_by("-is_start", "-is_here", "is_sample", "-similarity", "name", "pk")[:limit]
    )


def _named_business(raw: str, city: str | None) -> ParsedQuery | None:
    """Reads the phrase as a name, so "Best Nails Bukhara" is not taken apart into filters."""
    phrase, key = normalize(raw), to_latin(raw)
    if not key:
        return None
    cities = list(
        Business.objects.published().filter(name_key=key).order_by("pk")
        .values_list("location__district__city__slug", flat=True)
    )
    if not cities or _is_service(phrase):
        return None
    return ParsedQuery(
        words=phrase.split()[:8], name_key=key, city=city if city in cities else cities[0]
    )


def interpret(params: dict) -> ParsedQuery:
    """What the free-text query means once explicit filters have had their say."""
    districts = {
        d.slug: d for d in District.objects.filter(city__is_active=True).select_related("city")
    }
    parsed = _named_business(params.get("q", ""), params.get("city")) or parse_query(
        params.get("q", ""),
        {slug: list(d.names.values()) for slug, d in districts.items()},
        {d.city.slug: list(d.city.names.values()) for d in districts.values()},
    )
    for name in ("district", "max_price", "open"):
        if params.get(name) is not None:
            setattr(parsed, name, params[name])
    # The most specific place wins: a district, then a city in the phrase, then the chosen city.
    if parsed.district in districts:
        parsed.city = districts[parsed.district].city.slug
    parsed.city = parsed.city or params.get("city")
    if params.get("sort"):
        parsed.sort = params["sort"]
    phrase = " ".join(parsed.words)
    if phrase and not _is_service(phrase):
        parsed.in_name = to_latin(phrase)
    return parsed


def _paid_places(params: dict, parsed: ParsedQuery) -> list[str]:
    """Which placements count in this list. Only "recommended" has paid positions."""
    if parsed.sort not in (None, "recommended"):
        return []
    if params.get("placement"):
        return [params["placement"]]
    if params.get("bbox"):
        return [Placement.MAP]
    if parsed.words:
        return [Placement.SEARCH]
    return [Placement.CATEGORY, Placement.FEATURED] if params.get("category") else [Placement.FEATURED]


def search_businesses(params: dict, parsed: ParsedQuery):
    # A map shows whatever is inside it, wherever that is.
    city = None if params.get("bbox") else parsed.city
    # Without a position, and for visitors far from the city, each city has its own centre.
    origin = F("location__district__city__centre")
    if "lat" in params:
        here = Point(params["lng"], params["lat"], srid=4326)
        if not city or District.objects.filter(city__slug=city, centre__dwithin=(here, _LOCAL)).exists():
            origin = here

    found = (
        Business.objects.published()
        .filter(category__is_active=True, location__district__city__is_active=True)
        .annotate(distance=Distance("location__point", origin))
        .select_related("category", "location__district__city")
        .prefetch_related("services", "working_hours")
    )

    if params.get("category"):
        found = found.filter(
            Q(category__slug=params["category"]) | Q(category__parent__slug=params["category"])
        )
    if city:
        found = found.filter(location__district__city__slug=city)
    if parsed.district:
        found = found.filter(location__district__slug=parsed.district)
    if params.get("radius"):
        found = found.filter(location__point__dwithin=(origin, D(km=params["radius"])))
    if params.get("bbox"):
        box = Polygon.from_bbox(params["bbox"])
        box.srid = 4326
        found = found.filter(location__point__intersects=box)
    if params.get("min_rating"):
        found = found.filter(rating_average__gte=params["min_rating"])
    if params.get("verified"):
        found = found.filter(is_identity_verified=True)
    found = with_placements(found, _paid_places(params, parsed))
    if parsed.open:
        found = found.filter(_open_filter(parsed.open))

    # Price limits must be met by a single service, and by the one that was
    # searched for: "haircut under 100 000" is about the haircut.
    prices = Q()
    if params.get("min_price") is not None:
        prices &= Q(price__gte=params["min_price"])
    if parsed.max_price is not None:
        prices &= Q(price__lte=parsed.max_price)
    if prices:
        affordable = BusinessService.objects.filter(prices, business=OuterRef("pk"))
        affordable = affordable.filter(_named_service(parsed.words))
        found = found.filter(Exists(affordable))

    for index, word in enumerate(parsed.words):
        matches = Q()
        # "Зарина" also finds "Zarina". The text itself holds Cyrillic names in both alphabets.
        for script, spelling in enumerate(dict.fromkeys([word, to_latin(word)])):
            alias = f"similarity_{index}_{script}"
            found = found.alias(**{alias: TrigramWordSimilarity(spelling, "search_text")})
            matches |= Q(search_text__contains=spelling) | Q(**{f"{alias}__gte": _TYPO_SIMILARITY})
        found = found.filter(matches)

    if params.get("placement"):
        # Everyone paid the same, so the order changes from visit to visit.
        return found.exclude(promoted_in="").order_by("?")
    return _ordered(found, parsed.sort or "recommended", parsed)


def _ordered(found, sort: str, parsed: ParsedQuery):
    if sort == "nearest":
        return found.order_by("distance", "pk")
    if sort == "rating":
        return found.order_by(F("rating_average").desc(nulls_last=True), "-review_count", "pk")
    if sort == "reviews":
        return found.order_by("-review_count", "pk")
    if sort == "price":
        return found.annotate(lowest_price=Min("services__price")).order_by(
            F("lowest_price").asc(nulls_last=True), "pk"
        )
    if sort == "newest":
        return found.order_by(F("published_at").desc(nulls_last=True), "pk")

    # Recommended: the business that was asked for by name, then labelled paid placements,
    # then names that hold the words, then review-weighted rating with a small penalty for each
    # kilometre. Fictional listings come after real ones.
    in_name = Q(name_key__contains=parsed.in_name) if parsed.in_name else Q(pk__isnull=True)
    rating = Coalesce(F("rating_average"), Value(_PRIOR_RATING), output_field=FloatField())
    reviews = ExpressionWrapper(F("review_count") * 1.0, output_field=FloatField())
    return found.annotate(
        is_named=ExpressionWrapper(
            Q(name_key=parsed.name_key) & ~Q(name_key=""), output_field=BooleanField()
        ),
        is_in_name=ExpressionWrapper(in_name, output_field=BooleanField()),
        is_promoted=ExpressionWrapper(~Q(promoted_in=""), output_field=BooleanField()),
        score=ExpressionWrapper(
            (rating * reviews + _PRIOR_RATING * _PRIOR_REVIEWS) / (reviews + _PRIOR_REVIEWS)
            - ExpressionWrapper(F("distance"), output_field=FloatField()) / 1000 * 0.02,
            output_field=FloatField(),
        ),
    ).order_by("-is_named", "-is_promoted", "-is_in_name", "is_sample", "-score", "pk")
