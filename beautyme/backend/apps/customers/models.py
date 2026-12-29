from django.conf import settings
from django.db import models
from django.db.models import Q


class Favorite(models.Model):
    """A saved business, or a saved specialist."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="favorites")
    business = models.ForeignKey("businesses.Business", null=True, on_delete=models.CASCADE, related_name="+")
    employee = models.ForeignKey(
        "businesses.BusinessEmployee", null=True, on_delete=models.CASCADE, related_name="+"
    )
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(business=None, employee__isnull=False) | Q(business__isnull=False, employee=None),
                name="favorite_of_one_thing",
            ),
            models.UniqueConstraint(fields=["user", "business"], name="business_saved_once"),
            models.UniqueConstraint(fields=["user", "employee"], name="employee_saved_once"),
        ]
