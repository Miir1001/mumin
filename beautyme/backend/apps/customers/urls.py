from django.urls import path

from . import views

urlpatterns = [path("customer/favorites/", views.Favorites.as_view())]
