from django.urls import include, path

urlpatterns = [
    path("api/v1/", include("apps.locations.urls")),
    path("api/v1/", include("apps.categories.urls")),
    path("api/v1/", include("apps.businesses.urls")),
]
