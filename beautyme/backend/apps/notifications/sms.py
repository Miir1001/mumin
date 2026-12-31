"""Sending SMS. A provider is a function that takes (phone, text)."""

import logging

from django.conf import settings
from django.utils.module_loading import import_string

logger = logging.getLogger(__name__)


class SmsUnavailable(Exception):
    pass


def console(phone: str, text: str) -> None:
    """Development only: prints the message instead of sending it."""
    if not settings.DEBUG:
        raise SmsUnavailable("The console SMS provider is for development only.")
    print(f"\n  SMS to {phone}: {text}\n", flush=True)


def send_sms(phone: str, text: str) -> None:
    if not settings.SMS_PROVIDER:
        raise SmsUnavailable("SMS_PROVIDER is not set.")
    try:
        import_string(settings.SMS_PROVIDER)(phone, text)
    except SmsUnavailable:
        raise
    except Exception as error:
        # The text holds a code, so it must not reach the log.
        logger.exception("SMS provider failed")
        raise SmsUnavailable("The SMS provider failed.") from error
