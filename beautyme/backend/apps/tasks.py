"""Work that no request starts. The worker runs all of it every few minutes, so each task must
be safe to repeat."""

from datetime import timedelta

from django.contrib.sessions.models import Session
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import PhoneVerification
from apps.appointments.service import close_unanswered, complete_past, remind
from apps.billing.models import BusinessSubscription
from apps.notifications.models import Notification
from apps.notifications.service import notify_managers

WARN_BEFORE = timedelta(days=3)


@transaction.atomic
def ending_plans() -> None:
    now = timezone.now()
    paid = BusinessSubscription.objects.filter(ended_at=None).select_related("business", "plan")
    for row in paid.filter(ends_at__range=(now - timedelta(days=2), now + WARN_BEFORE)):
        if paid.filter(business=row.business, ends_at__gt=row.ends_at).exists():
            continue  # Already renewed.
        kind = "PLAN_ENDED" if row.ends_at <= now else "PLAN_ENDING"
        notify_managers(row.business, kind, primary_only=True, key=f"{kind}:{row.pk}",
                        plan=row.plan.names, when=row.ends_at.isoformat())


def forget_old() -> None:
    now = timezone.now()
    Session.objects.filter(expire_date__lt=now).delete()
    PhoneVerification.objects.filter(created_at__lt=now - timedelta(days=30)).delete()
    Notification.objects.filter(created_at__lt=now - timedelta(days=365)).delete()


def run_all() -> None:
    for task in (close_unanswered, complete_past, remind, ending_plans, forget_old):
        task()
