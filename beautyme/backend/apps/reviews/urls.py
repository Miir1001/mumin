from django.urls import path

from . import views

urlpatterns = [
    path("businesses/<slug:slug>/reviews/", views.BusinessReviews.as_view()),
    path("customer/reviews/", views.OwnReviews.as_view()),
    path("customer/reviews/<int:pk>/", views.OwnReviewItem.as_view()),
    path("owner/reviews/", views.OwnerReviews.as_view()),
    path("owner/reviews/<int:pk>/", views.OwnerReply.as_view()),
    path("reports/", views.Reports.as_view()),
    path("admin/reviews/", views.AdminReviews.as_view()),
    path("admin/reviews/<int:pk>/", views.ModerateReview.as_view()),
    path("admin/reports/", views.AdminReports.as_view()),
    path("admin/reports/<int:pk>/", views.DecideReport.as_view()),
]
