from django.urls import path

from . import views

urlpatterns = [
    path("auth/session/", views.Session.as_view()),
    path("auth/register/code/", views.RegistrationCode.as_view()),
    path("auth/register/", views.Register.as_view(create="create_owner")),
    path("auth/register/customer/", views.Register.as_view(create="create_customer")),
    path("auth/become-owner/", views.BecomeOwner.as_view()),
    path("auth/email/", views.EmailLink.as_view()),
    path("auth/email/confirm/", views.ConfirmEmail.as_view()),
    path("auth/login/", views.Login.as_view()),
    path("auth/logout/", views.Logout.as_view()),
    path("auth/password/code/", views.ResetCode.as_view()),
    path("auth/password/", views.ResetPassword.as_view()),
    path("auth/account/", views.Account.as_view()),
    path("auth/account/password/", views.ChangePassword.as_view()),
]
