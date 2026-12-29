from django.urls import path

from . import owner_views as owner
from .views import BusinessDetail, BusinessSearch, MapBusinesses, NearbyBusinesses

urlpatterns = [
    path("businesses/", BusinessSearch.as_view(), name="business-search"),
    path("businesses/nearby/", NearbyBusinesses.as_view(), name="business-nearby"),
    path("businesses/map/", MapBusinesses.as_view(), name="business-map"),
    path("businesses/<slug:slug>/", BusinessDetail.as_view(), name="business-detail"),
    path("owner/businesses/", owner.OwnerBusinesses.as_view()),
    path("owner/businesses/<int:pk>/", owner.OwnerBusiness.as_view()),
    path("owner/businesses/<int:pk>/publish/", owner.PublishBusiness.as_view()),
    path("owner/businesses/<int:pk>/photos/", owner.BusinessPhotos.as_view()),
    path("owner/businesses/<int:pk>/photos/<int:media_pk>/", owner.BusinessPhoto.as_view()),
]
