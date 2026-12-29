from django.db import models

from apps.translation import TranslatedName


class BusinessCategory(TranslatedName):
    slug = models.SlugField(unique=True)
    parent = models.ForeignKey(
        "self", null=True, blank=True, on_delete=models.PROTECT, related_name="children"
    )
    # Extra words people type for this category, in any language.
    keywords = models.CharField(max_length=300, blank=True)
    position = models.PositiveSmallIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name_plural = "business categories"
        ordering = ["position", "name_uz"]
