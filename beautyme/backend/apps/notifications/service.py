"""notify() is the one way to tell somebody something."""

from datetime import timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import User

from .channels import Undeliverable, email_ready, send_email, send_telegram, telegram_ready
from .models import Delivery, Notification
from .sms import SmsUnavailable, send_sms
from .texts import TEXTS, URGENT, render

Channel = Delivery.Channel
MAX_ATTEMPTS = 5
# A late "your appointment is confirmed" only confuses.
GIVE_UP_AFTER = timedelta(hours=12)


def _channels(user: User, kind: str) -> list[str]:
    found = []
    if user.telegram_chat_id and telegram_ready():
        found.append(Channel.TELEGRAM)
    elif kind in URGENT and user.notify_sms and user.phone_verified_at and settings.SMS_PROVIDER:
        found.append(Channel.SMS)
    if user.notify_email and user.email and user.email_verified_at and email_ready():
        found.append(Channel.EMAIL)
    return found


def notify(users, kind: str, key: str | None = None, **data) -> None:
    """Call inside the transaction that makes the change. Sending happens later, in the worker."""
    assert kind in TEXTS, kind
    for user in users:
        if not user.is_active:
            continue
        if key:
            message, created = Notification.objects.get_or_create(
                user=user, key=key, defaults={"kind": kind, "data": data}
            )
            if not created:
                continue
        else:
            message = Notification.objects.create(user=user, kind=kind, data=data)
        Delivery.objects.bulk_create(
            Delivery(notification=message, channel=channel, due_at=timezone.now())
            for channel in _channels(user, kind)
        )


def notify_managers(business, kind: str, *, primary_only: bool = False, **data) -> None:
    links = {"businesses__business": business, "businesses__is_active": True}
    if primary_only:
        links["businesses__ownership_role"] = "PRIMARY"
    notify(User.objects.filter(**links), kind, business=business.name, **data)


def notify_admin(kind: str, **data) -> None:
    notify(User.objects.filter(role=User.Role.SUPER_ADMIN), kind, **data)


def _send(delivery: Delivery) -> None:
    message = delivery.notification
    user = message.user
    text, page = render(message.kind, message.data, user.language)
    link = f"{settings.SITE_URL}{'' if user.language == 'uz' else f'/{user.language}'}{page}"
    if delivery.channel == Channel.SMS:
        try:
            send_sms(user.phone_number, f"BeautyMe: {text}")
        except SmsUnavailable as error:
            raise Undeliverable(str(error)) from error
    elif delivery.channel == Channel.EMAIL:
        send_email(user.email, f"BeautyMe: {text}"[:120].splitlines()[0], f"{text}\n\n{link}")
    elif user.telegram_chat_id:
        try:
            send_telegram(user.telegram_chat_id, f"{text}\n{link}")
        except Undeliverable as error:
            if error.final:
                User.objects.filter(pk=user.pk).update(telegram_chat_id=None)
            raise


def deliver_next() -> bool:
    """Sends one waiting message. False when there is none. Several workers may run at once."""
    now = timezone.now()
    with transaction.atomic():
        delivery = Delivery.objects.select_for_update(skip_locked=True, of=("self",)).filter(
            status=Delivery.Status.PENDING, due_at__lte=now
        ).select_related("notification__user").order_by("due_at").first()
        if delivery is None:
            return False
        delivery.attempts += 1
        too_late = delivery.notification.created_at < now - GIVE_UP_AFTER
        try:
            if too_late:
                raise Undeliverable("Too late.", final=True)
            _send(delivery)
            delivery.status = Delivery.Status.SENT
        except Undeliverable as error:
            if error.final or delivery.attempts >= MAX_ATTEMPTS:
                delivery.status = Delivery.Status.FAILED
            else:
                delivery.due_at = now + timedelta(minutes=2 ** delivery.attempts)
        delivery.save()
    return True
