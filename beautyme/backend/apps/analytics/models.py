from django.db import models


class DailyStat(models.Model):
    """How often something happened to a business on one day. Nothing about who did it."""

    class Kind(models.TextChoices):
        VIEW = "VIEW"  # Profile page opened
        PREVIEW = "PREVIEW"  # Quick preview opened from a list
        MARKER = "MARKER"  # Opened from the map
        APPEARANCE = "APPEARANCE"  # Seen in a list or a search
        MAP = "MAP"  # Seen as a pin or in the list beside the map
        PHONE = "PHONE"
        WEBSITE = "WEBSITE"
        INSTAGRAM = "INSTAGRAM"
        TELEGRAM = "TELEGRAM"
        DIRECTIONS = "DIRECTIONS"
        # Counted by the server when they are stored, never on a visitor's word.
        BOOKING = "BOOKING"
        FAVORITE = "FAVORITE"

    OPENS = (Kind.VIEW, Kind.PREVIEW, Kind.MARKER)
    FROM_SERVER = (Kind.BOOKING, Kind.FAVORITE)
    CONTACTS = (Kind.PHONE, Kind.WEBSITE, Kind.INSTAGRAM, Kind.TELEGRAM, Kind.DIRECTIONS)

    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="daily_stats"
    )
    date = models.DateField()
    kind = models.CharField(max_length=10, choices=Kind)
    count = models.PositiveIntegerField()

    class Meta:
        constraints = [
            models.UniqueConstraint(fields=["business", "date", "kind"], name="one_count_per_day")
        ]
        indexes = [models.Index(fields=["date", "kind"])]
