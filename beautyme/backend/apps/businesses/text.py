import re

_APOSTROPHES = re.compile("[ʻʼ‘’'`´]")
_SEPARATORS = re.compile(r"[^\w]+")


def normalize(text: str) -> str:
    """Lower-case, unify ё, and drop the apostrophes people type for oʻ, gʻ and ʼ."""
    text = _APOSTROPHES.sub("", text.lower()).replace("ё", "е")
    return _SEPARATORS.sub(" ", text).strip()
