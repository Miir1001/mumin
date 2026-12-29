from django.conf import settings
from django.conf.urls.static import static
from django.db import connection
from django.http import HttpResponse
from django.urls import include, path


def health(request):
    """For the load balancer: the process answers and reaches the database."""
    connection.ensure_connection()
    return HttpResponse("ok", content_type="text/plain")


urlpatterns = [
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.locations.urls")),
    path("api/v1/", include("apps.categories.urls")),
    path("api/v1/", include("apps.businesses.urls")),
    path("api/v1/", include("apps.administration.urls")),
    path("api/v1/", include("apps.billing.urls")),
    path("api/v1/", include("apps.analytics.urls")),
    path("api/v1/", include("apps.notifications.urls")),
    path("api/v1/", include("apps.appointments.urls")),
    path("api/v1/", include("apps.reviews.urls")),
    path("api/v1/", include("apps.customers.urls")),
    path("api/v1/health/", health),
]

# Development only: static() returns nothing when DEBUG is off.
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
