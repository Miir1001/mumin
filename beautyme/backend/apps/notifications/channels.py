"""Ways to reach someone who is not on the site. Each raises Undeliverable."""

import json
import logging
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from django.conf import settings
from django.core.mail import send_mail

logger = logging.getLogger(__name__)


class Undeliverable(Exception):
    """`final` means that trying again cannot help."""

    def __init__(self, message: str, final: bool = False):
        super().__init__(message)
        self.final = final


def email_ready() -> bool:
    return bool(settings.EMAIL_HOST or settings.DEBUG)


def telegram_ready() -> bool:
    return all(settings.TELEGRAM.values())


def send_email(address: str, subject: str, text: str) -> None:
    if not email_ready():
        raise Undeliverable("EMAIL_HOST is not set.")
    try:
        send_mail(subject, text, None, [address])
    except Exception as error:
        logger.warning("Email failed: %s", type(error).__name__)
        raise Undeliverable("The mail server failed.") from error


def send_telegram(chat_id: int, text: str) -> None:
    if not telegram_ready():
        raise Undeliverable("Telegram is not configured.")
    request = Request(
        f"https://api.telegram.org/bot{settings.TELEGRAM['TOKEN']}/sendMessage",
        json.dumps({"chat_id": chat_id, "text": text}).encode(), {"Content-Type": "application/json"},
    )
    try:
        with urlopen(request, timeout=10):
            pass
    except HTTPError as error:
        # 403: the person blocked the bot. The address holds the token, so it is not logged.
        raise Undeliverable(f"Telegram answered {error.code}.", final=error.code == 403) from None
    except OSError as error:
        raise Undeliverable(f"Telegram: {type(error).__name__}") from None
