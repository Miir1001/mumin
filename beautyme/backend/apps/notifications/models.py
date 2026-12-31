from django.conf import settings
from django.db import models
from django.db.models import Q


class Notification(models.Model):
    """One message to one person. The text is made from `kind` and `data` when it is shown."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications")
    kind = models.CharField(max_length=24)
    data = models.JSONField(default=dict)
    # Keeps a repeated check from saying the same thing twice.
    key = models.CharField(max_length=60, null=True)
    read_at = models.DateTimeField(null=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["user"], condition=Q(read_at=None), name="unread_notifications")]
        constraints = [models.UniqueConstraint(fields=["user", "key"], name="one_notification_per_key")]


class Delivery(models.Model):
    """A copy outside the site. `manage.py worker` sends it."""

    class Channel(models.TextChoices):
        SMS = "SMS"
        EMAIL = "EMAIL"
        TELEGRAM = "TELEGRAM"

    class Status(models.TextChoices):
        PENDING = "PENDING"
        SENT = "SENT"
        FAILED = "FAILED"

    notification = models.ForeignKey(Notification, on_delete=models.CASCADE, related_name="deliveries")
    channel = models.CharField(max_length=8, choices=Channel)
    status = models.CharField(max_length=7, choices=Status, default=Status.PENDING)
    attempts = models.PositiveSmallIntegerField(default=0)
    due_at = models.DateTimeField()

    class Meta:
        verbose_name_plural = "deliveries"
        indexes = [models.Index(fields=["due_at"], condition=Q(status="PENDING"), name="due_deliveries")]
