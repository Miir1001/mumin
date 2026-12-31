"""One-time SMS codes: issuing them and checking them."""

import secrets
from datetime import timedelta

from django.db import connection, transaction
from django.db.models import F
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from rest_framework.exceptions import APIException, ValidationError

from apps.notifications.sms import SmsUnavailable, send_sms

from .models import PhoneVerification

LIFETIME = timedelta(minutes=5)
RESEND_AFTER = timedelta(seconds=60)
MAX_ATTEMPTS = 5
MAX_PER_DAY = 8

TEXTS = {
    "uz": "BeautyMe tasdiqlash kodi: {code}. Uni hech kimga aytmang.",
    "ru": "Код подтверждения BeautyMe: {code}. Никому его не сообщайте.",
    "en": "Your BeautyMe code: {code}. Do not share it with anyone.",
}


class CodeLimit(APIException):
    status_code = 429
    default_code = "code_limit"
    default_detail = "Too many codes were requested for this number."

    def __init__(self, wait: float, code: str = "code_limit"):
        super().__init__(code=code)
        self.wait = wait


class SmsFailed(APIException):
    status_code = 503
    default_code = "sms_unavailable"
    default_detail = "The message could not be sent."


def _hash(phone: str, purpose: str, code: str) -> str:
    return salted_hmac(f"phone-code:{purpose}:{phone}", code, algorithm="sha256").hexdigest()


def issue_code(phone: str, purpose: str, language: str, *, deliver: bool = True) -> str:
    """Sends a new code. With deliver=False the limits apply but nothing is sent."""
    now = timezone.now()
    code = f"{secrets.randbelow(1_000_000):06d}"
    with transaction.atomic():
        # One request at a time per number, so parallel ones cannot pass the limits.
        with connection.cursor() as cursor:
            cursor.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [f"code:{phone}"])
        recent = PhoneVerification.objects.filter(
            phone_number=phone, created_at__gt=now - timedelta(days=1)
        ).order_by("-created_at")
        newest = recent.first()
        if newest and newest.created_at + RESEND_AFTER > now:
            raise CodeLimit((newest.created_at + RESEND_AFTER - now).total_seconds(), "code_too_soon")
        if recent.count() >= MAX_PER_DAY:
            raise CodeLimit((recent.last().created_at + timedelta(days=1) - now).total_seconds())
        issued = PhoneVerification.objects.create(
            phone_number=phone, purpose=purpose, code_hash=_hash(phone, purpose, code),
            expires_at=now + LIFETIME,
        )
    if deliver:
        try:
            send_sms(phone, TEXTS[language].format(code=code))
        except SmsUnavailable as error:
            issued.delete()  # Nothing was sent, so it must not count.
            raise SmsFailed() from error
    return code


def use_code(phone: str, purpose: str, code: str) -> None:
    """Consumes the newest code, or raises. Older codes stop working at once."""
    now = timezone.now()
    newest = PhoneVerification.objects.filter(
        phone_number=phone, purpose=purpose
    ).order_by("-created_at").first()
    if newest is None or newest.consumed_at or newest.expires_at <= now:
        raise ValidationError({"code": "Request a new code."}, code="code_expired")
    row = PhoneVerification.objects.filter(pk=newest.pk)
    # Count first, in one statement, so parallel guesses cannot exceed the limit.
    if not row.filter(attempts__lt=MAX_ATTEMPTS).update(attempts=F("attempts") + 1):
        raise ValidationError({"code": "Request a new code."}, code="code_expired")
    if not constant_time_compare(newest.code_hash, _hash(phone, purpose, code)):
        raise ValidationError({"code": "Wrong code."}, code="code_wrong")
    if not row.filter(consumed_at=None).update(consumed_at=now):
        raise ValidationError({"code": "Request a new code."}, code="code_expired")
