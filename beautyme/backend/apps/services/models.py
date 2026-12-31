from django.core.validators import MinValueValidator
from django.db import models

from apps.businesses.text import normalize
from apps.translation import TranslatedName


class BusinessService(TranslatedName):
    business = models.ForeignKey(
        "businesses.Business", on_delete=models.CASCADE, related_name="services"
    )
    description = models.CharField(max_length=300, blank=True)
    price = models.PositiveIntegerField(help_text="UZS")
    duration_minutes = models.PositiveSmallIntegerField(validators=[MinValueValidator(5)])

    search_text = models.CharField(max_length=400, blank=True, editable=False)

    class Meta:
        ordering = ["id"]

    def save(self, *args, **kwargs):
        self.search_text = normalize(" / ".join(self.names.values()))
        super().save(*args, **kwargs)
