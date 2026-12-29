from django.urls import path, re_path

from . import views

urlpatterns = [
    path("site/", views.Site.as_view()),
    path("admin/overview/", views.Overview.as_view()),
    path("admin/businesses/", views.Businesses.as_view()),
    path("admin/businesses/<int:pk>/status/", views.BusinessStatus.as_view()),
    path("admin/businesses/<int:pk>/owners/", views.BusinessOwners.as_view()),
    path("admin/businesses/<int:pk>/owners/<int:user_pk>/", views.BusinessOwnerLink.as_view()),
    path("admin/owners/", views.Owners.as_view()),
    path("admin/owners/<int:pk>/status/", views.OwnerStatus.as_view()),
    path("admin/categories/", views.Categories.as_view()),
    path("admin/categories/<int:pk>/", views.Category.as_view()),
    path("admin/cities/", views.Cities.as_view()),
    path("admin/cities/<int:pk>/", views.CityItem.as_view()),
    path("admin/cities/<int:city_pk>/districts/", views.CityDistricts.as_view()),
    path("admin/districts/<int:pk>/", views.DistrictItem.as_view()),
    path("admin/change-requests/", views.ChangeRequests.as_view()),
    path("admin/change-requests/<int:pk>/", views.ChangeDecision.as_view()),
    path("admin/audit-logs/", views.AuditLog.as_view()),
    re_path("^admin/settings/(?P<key>platform|homepage)/$", views.Setting.as_view()),
]
