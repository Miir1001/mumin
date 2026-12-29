from django.contrib.gis.db import models

from apps.translation import TranslatedName


class City(TranslatedName):
    slug = models.SlugField(unique=True)
    centre = models.PointField(geography=True)
    is_active = models.BooleanField(default=False)

    class Meta:
        verbose_name_plural = "cities"
        ordering = ["name_uz"]


class District(TranslatedName):
    city = models.ForeignKey(City, on_delete=models.PROTECT, related_name="districts")
    slug = models.SlugField()
    centre = models.PointField(geography=True)

    class Meta:
        ordering = ["name_uz"]
        constraints = [
            models.UniqueConstraint(fields=["city", "slug"], name="district_slug_unique_in_city")
        ]
