from django.db import models

LANGUAGES = ("uz", "ru", "en")


class TranslatedName(models.Model):
    """A name in every supported language. Uzbek is required, others fall back to it."""

    name_uz = models.CharField(max_length=120)
    name_ru = models.CharField(max_length=120, blank=True)
    name_en = models.CharField(max_length=120, blank=True)

    class Meta:
        abstract = True

    def __str__(self) -> str:
        return self.name_uz

    @property
    def names(self) -> dict[str, str]:
        return {lang: getattr(self, f"name_{lang}") or self.name_uz for lang in LANGUAGES}
