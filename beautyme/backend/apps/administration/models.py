from django.conf import settings
from django.db import models


class AdminAuditLog(models.Model):
    """What the Super Admin did. A database trigger refuses updates and deletions."""

    actor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    action = models.CharField(max_length=40)
    target_type = models.CharField(max_length=30)
    target_id = models.CharField(max_length=30)
    # The name at that time, so the entry still makes sense after a rename.
    target_label = models.CharField(max_length=200)
    changes = models.JSONField(default=dict)
    note = models.CharField(max_length=500, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        indexes = [models.Index(fields=["target_type", "target_id"])]


class PlatformSetting(models.Model):
    """One JSON document per key. serializers.py defines what each may hold."""

    key = models.CharField(primary_key=True, max_length=20)
    value = models.JSONField()
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self) -> str:
        return self.key


DEFAULTS = {
    "platform": {"contact_email": "", "support_phone": "", "min_description": 20, "min_photos": 0,
                 # Hours before a visit, days ahead, hours before a confirmed visit.
                 "booking_notice": 2, "booking_window": 30, "booking_cancel": 3,
                 # Days after a visit.
                 "review_window": 60, "reviews_checked_first": False},
    "homepage": {
        "hero_title": {}, "hero_subtitle": {}, "banners": [], "featured": [],
        "sections": [
            {"key": key, "is_visible": True} for key in
            ("banners", "nearby", "picks", "featured", "rankings", "nails", "recent", "partner")
        ],
    },
}


def setting(key: str) -> dict:
    stored = PlatformSetting.objects.filter(pk=key).values_list("value", flat=True).first()
    return {**DEFAULTS[key], **(stored or {})}


def platform_settings() -> dict:
    return setting("platform")
