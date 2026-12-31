"""Proving that an email address belongs to the account."""

from django.conf import settings
from django.core import signing
from django.utils import timezone
from rest_framework.exceptions import APIException

from apps.notifications.channels import Undeliverable, send_email

from .models import User

SALT = "confirm-email"
LIFETIME = 3 * 24 * 3600
TEXTS = {
    "uz": ("Email manzilingizni tasdiqlang", "BeautyMe xabarlarini olish uchun havolani oching:"),
    "ru": ("Подтвердите адрес почты", "Чтобы получать сообщения BeautyMe на этот адрес, откройте ссылку:"),
    "en": ("Confirm your email address", "Open this link to receive BeautyMe messages at this address:"),
}


class EmailFailed(APIException):
    status_code = 503
    default_code = "email_unavailable"
    default_detail = "The message could not be sent."


def send_confirmation(user: User) -> None:
    token = signing.dumps([user.pk, user.email], salt=SALT)
    subject, text = TEXTS[user.language]
    prefix = "" if user.language == "uz" else f"/{user.language}"
    try:
        send_email(user.email, subject, f"{text}\n\n{settings.SITE_URL}{prefix}/confirm-email?token={token}")
    except Undeliverable as error:
        raise EmailFailed() from error


def confirm_email(token: str) -> bool:
    try:
        pk, address = signing.loads(token, salt=SALT, max_age=LIFETIME)
    except signing.BadSignature:
        return False
    # An address that was changed since then is not confirmed by an old link.
    return bool(User.objects.filter(pk=pk, email=address).update(email_verified_at=timezone.now()))
