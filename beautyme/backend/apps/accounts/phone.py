import re

from rest_framework import serializers

_UZBEK = re.compile(r"^\+998[2-9]\d{8}$")


def normalize_phone(value: str) -> str | None:
    """+998XXXXXXXXX, or None if this is not an Uzbek number."""
    digits = re.sub(r"[\s().-]+", "", value)
    if re.fullmatch(r"\d{9}", digits):
        digits = f"+998{digits}"
    elif re.fullmatch(r"998\d{9}", digits):
        digits = f"+{digits}"
    return digits if _UZBEK.match(digits) else None


class PhoneField(serializers.CharField):
    default_error_messages = {"invalid_phone": "Enter an Uzbek phone number."}

    def __init__(self, **kwargs):
        super().__init__(max_length=30, **kwargs)

    def to_internal_value(self, data):
        text = super().to_internal_value(data)
        if not text:
            return text
        phone = normalize_phone(text)
        if phone is None:
            self.fail("invalid_phone")
        return phone
