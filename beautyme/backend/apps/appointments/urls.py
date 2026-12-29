from django.urls import path

from . import views

urlpatterns = [
    path("businesses/<slug:slug>/availability/", views.Availability.as_view()),
    path("customer/appointments/", views.OwnAppointments.as_view()),
    path("customer/appointments/<int:pk>/", views.OwnAppointment.as_view()),
    path("owner/appointments/", views.BusinessAppointments.as_view()),
    path("owner/appointments/counts/", views.AppointmentCounts.as_view()),
    path("owner/appointments/<int:pk>/", views.DecideAppointment.as_view()),
    path("owner/businesses/<int:pk>/calendar/", views.Calendar.as_view()),
    path("owner/businesses/<int:pk>/bookings/", views.Bookings.as_view()),
    path("owner/businesses/<int:pk>/blocks/", views.Blocks.as_view()),
    path("owner/businesses/<int:pk>/blocks/<int:block_pk>/", views.Block.as_view()),
    path("admin/appointments/", views.AdminAppointments.as_view()),
]
