"""Turns phrases such as "best manicure in Mirabad under 150,000" into filters."""

import re
from dataclasses import dataclass, field

from .text import normalize

_NUMBER = r"(\d+(?:\s\d{3})*)\s*(k|ming|тыс\w*|тысяч\w*)?"
_CURRENCY = r"(?:\s*(?:uzs|sum|som\w*|сум\w*))?"
_MAX_PRICE = [
    re.compile(rf"\b(?:under|below|up to|less than|до|дешевле|не дороже)\s+{_NUMBER}{_CURRENCY}\b"),
    # Uzbek puts the limit after the number: "150 000 soʻmgacha".
    re.compile(rf"\b{_NUMBER}\s*(?:som|sum|uzs)?\s*(?:gacha|dan arzon|dan kam)\b"),
]
_NEAR = re.compile(
    r"\b(near me|nearby|near|closest|nearest|рядом со мной|рядом|поблизости|ближайш\w*|"
    r"yaqin atrofda\w*|yaqinimda\w*|yonimda\w*|eng yaqin|yaqin\w*)\b"
)
_OPEN_NOW = re.compile(r"\b(open now|открыт\w* сейчас|сейчас открыт\w*|hozir ochiq)\b")
_OPEN_TODAY = re.compile(r"\b(open today|открыт\w* сегодня|сегодня открыт\w*|bugun ochiq)\b")
_BEST = re.compile(r"\b(best|top rated|top|лучш\w*|eng yaxshi)\b")
_CHEAP = re.compile(r"\b(cheapest|cheap|недорог\w*|дешев\w*|arzon\w*)\b")
_NOISE = {
    "a", "an", "the", "in", "at", "for", "and", "with", "district", "region",
    "в", "во", "на", "и", "для", "с", "район", "районе", "область", "области", "город", "городе",
    "va", "bilan", "uchun", "tumani", "tumanida", "viloyati", "viloyatida",
}
# Places that are also ordinary words, first names, streets or metro stations ("uzun soch" is long hair,
# "akne qarshi" is against acne). They count only alone or with the Uzbek ending for "in": "Qarshida".
_AMBIGUOUS = {
    "qarshi", "uzun", "узун", "pop", "пап", "kitob", "nishon", "marhamat", "мархамат", "kasbi", "касби",
    "касан", "koson", "olot", "sox", "сох", "бука", "boston", "shirin", "ширин", "muborak", "furqat",
    "фуркат", "beruniy", "беруни", "beruni", "mirishkor", "миришкор", "dostlik", "paxtakor", "пахтакор",
    "pakhtakor",
}


@dataclass
class ParsedQuery:
    words: list[str] = field(default_factory=list)
    district: str | None = None
    city: str | None = None
    max_price: int | None = None
    open: str | None = None
    sort: str | None = None
    # Set when the whole phrase is the name of a business.
    name_key: str = ""
    # The words in Latin letters, unless they name a service: names that hold them rank higher.
    in_name: str = ""


def _find_place(text: str, places: dict[str, list[str]]) -> tuple[str | None, str]:
    """The place named in the text, and the text without it. "Tashkent region" is tried before "Tashkent"."""
    named = {(normalize(name), slug) for slug, names in places.items() for name in names}
    for name, slug in sorted(named, key=lambda pair: (-len(pair[0]), pair)):
        stem = name.removesuffix("а")
        if stem not in text:
            continue
        if name in _AMBIGUOUS:
            pattern = re.compile(rf"\b{name}da\b|^\s*{name}\s*$")
        else:
            # Endings are allowed: "Mirobodda", "в Мирабаде", "на Чиланзаре", "в Бухаре".
            pattern = re.compile(rf"\b{re.escape(stem)}\w{{0,4}}\b")
        if pattern.search(text):
            return slug, pattern.sub(" ", text)
    return None, text


def parse_query(
    raw: str, districts: dict[str, list[str]], cities: dict[str, list[str]] | None = None
) -> ParsedQuery:
    """`districts` and `cities` map a slug to its names in every language."""
    parsed = ParsedQuery()
    # Join "150,000" before punctuation is stripped.
    text = normalize(re.sub(r"(?<=\d)[,.\u00a0](?=\d{3}\b)", "", raw))

    for pattern in _MAX_PRICE:
        if match := pattern.search(text):
            amount = int(match[1].replace(" ", ""))
            parsed.max_price = amount * 1000 if match[2] else amount
            text = text[: match.start()] + " " + text[match.end() :]
            break

    for pattern, attribute, value in (
        (_OPEN_NOW, "open", "now"), (_OPEN_TODAY, "open", "today"),
        (_NEAR, "sort", "nearest"), (_BEST, "sort", "rating"), (_CHEAP, "sort", "price"),
    ):
        text, hits = pattern.subn(" ", text)
        if hits and getattr(parsed, attribute) is None:
            setattr(parsed, attribute, value)

    text = re.sub(r"\bташкентск\w+ област\w+", "ташкентская область", text)
    # Districts first: "Old Bukhara" also contains the name of its city.
    parsed.district, text = _find_place(text, districts)
    parsed.city, text = _find_place(text, cities or {})

    parsed.words = [w for w in text.split() if w not in _NOISE][:8]
    return parsed
