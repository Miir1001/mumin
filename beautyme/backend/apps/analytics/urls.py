from django.urls import path

from . import views
from .tracking import Events

urlpatterns = [
    path("events/", Events.as_view()),
    path("owner/analytics/", views.OwnerSummary.as_view()),
    path("owner/businesses/<int:pk>/analytics/", views.BusinessAnalytics.as_view()),
    path("admin/analytics/", views.PlatformAnalytics.as_view()),
]
