from django.conf import settings
from django.conf.urls.static import static
from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("apps.accounts.urls")),
    path("api/v1/", include("apps.locations.urls")),
    path("api/v1/", include("apps.categories.urls")),
    path("api/v1/", include("apps.businesses.urls")),
    path("api/v1/", include("apps.administration.urls")),
    path("api/v1/", include("apps.billing.urls")),
    path("api/v1/", include("apps.analytics.urls")),
]

# Development only: static() returns nothing when DEBUG is off.
urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
