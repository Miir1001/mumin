from django.urls import path

from .views import CityList

urlpatterns = [path("locations/", CityList.as_view(), name="locations")]
