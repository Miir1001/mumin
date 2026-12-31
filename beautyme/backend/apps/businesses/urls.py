from django.urls import path

from . import change_views as changes
from . import owner_views as owner
from .views import BusinessDetail, BusinessNames, BusinessSearch, MapBusinesses, NearbyBusinesses

urlpatterns = [
    path("businesses/", BusinessSearch.as_view(), name="business-search"),
    path("businesses/nearby/", NearbyBusinesses.as_view(), name="business-nearby"),
    path("businesses/map/", MapBusinesses.as_view(), name="business-map"),
    path("businesses/names/", BusinessNames.as_view(), name="business-names"),
    path("businesses/<slug:slug>/", BusinessDetail.as_view(), name="business-detail"),
    path("owner/businesses/", owner.OwnerBusinesses.as_view()),
    path("owner/businesses/<int:pk>/", owner.OwnerBusiness.as_view()),
    path("owner/businesses/<int:pk>/publish/", owner.PublishBusiness.as_view()),
    path("owner/businesses/<int:pk>/photos/", owner.BusinessPhotos.as_view()),
    path("owner/businesses/<int:pk>/photos/<int:media_pk>/", owner.BusinessPhoto.as_view()),
    path("owner/businesses/<int:pk>/employees/", owner.Employees.as_view()),
    path("owner/businesses/<int:pk>/employees/<int:employee_pk>/", owner.Employee.as_view()),
    path("owner/businesses/<int:pk>/offers/", owner.Offers.as_view()),
    path("owner/businesses/<int:pk>/offers/<int:offer_pk>/", owner.Offer.as_view()),
    path("owner/businesses/<int:pk>/managers/", owner.Managers.as_view()),
    path("owner/businesses/<int:pk>/managers/<int:user_pk>/", owner.Manager.as_view()),
    path("owner/businesses/<int:pk>/change-requests/", changes.RequestChange.as_view()),
    path("owner/change-requests/", changes.OwnChangeRequests.as_view()),
    path("owner/change-requests/<int:pk>/", changes.OwnChangeRequest.as_view()),
]
