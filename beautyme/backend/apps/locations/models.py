from django.contrib.gis.db import models

from apps.translation import TranslatedName


class City(TranslatedName):
    slug = models.SlugField(unique=True)
    centre = models.PointField(geography=True)
    is_active = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "cities"
        # The launch city comes first and is the default.
        ordering = ["pk"]


class District(TranslatedName):
    city = models.ForeignKey(City, on_delete=models.PROTECT, related_name="districts")
    # Unique across cities, because links name only the district.
    slug = models.SlugField(unique=True)
    centre = models.PointField(geography=True)

    class Meta:
        ordering = ["name_uz"]
