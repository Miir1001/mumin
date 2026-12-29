import re

_APOSTROPHES = re.compile("[ʻʼ‘’'`´]")
_SEPARATORS = re.compile(r"[^\w]+")


def normalize(text: str) -> str:
    """Lower-case, unify ё, and drop the apostrophes people type for oʻ, gʻ and ʼ."""
    text = _APOSTROPHES.sub("", text.lower()).replace("ё", "е")
    return _SEPARATORS.sub(" ", text).strip()


_CYRILLIC = dict(zip(
    "абвгдежзийклмнопрстуфхцчшщъыьэюяўқғҳ",
    ["a", "b", "v", "g", "d", "e", "j", "z", "i", "y", "k", "l", "m", "n", "o", "p", "r", "s",
     "t", "u", "f", "x", "ts", "ch", "sh", "sh", "", "i", "", "e", "yu", "ya", "o", "q", "g", "h"],
    strict=True,
))


def to_latin(text: str) -> str:
    """Normalized text in Latin letters, close to Uzbek spelling."""
    return "".join(_CYRILLIC.get(letter, letter) for letter in normalize(text))
