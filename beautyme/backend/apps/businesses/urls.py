from django.urls import path

from .views import BusinessDetail, BusinessSearch, MapBusinesses, NearbyBusinesses

urlpatterns = [
    path("businesses/", BusinessSearch.as_view(), name="business-search"),
    path("businesses/nearby/", NearbyBusinesses.as_view(), name="business-nearby"),
    path("businesses/map/", MapBusinesses.as_view(), name="business-map"),
    path("businesses/<slug:slug>/", BusinessDetail.as_view(), name="business-detail"),
]
