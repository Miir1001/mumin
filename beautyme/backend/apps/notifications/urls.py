from django.urls import path, re_path

from . import views

urlpatterns = [
    path("notifications/", views.Notifications.as_view()),
    path("notifications/telegram/", views.Telegram.as_view()),
    # The site's proxy drops the last slash, so both forms work.
    re_path("^telegram/webhook/?$", views.TelegramWebhook.as_view()),
]
