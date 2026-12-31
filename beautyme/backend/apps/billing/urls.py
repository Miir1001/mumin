from django.urls import path, re_path

from . import admin_views as admin
from . import views as owner
from .click import ClickWebhook
from .payme import PaymeWebhook

urlpatterns = [
    path("plans/", owner.Plans.as_view()),
    path("owner/subscriptions/", owner.Subscriptions.as_view()),
    path("owner/businesses/<int:pk>/subscription/", owner.BusinessPlan.as_view()),
    path("owner/ad-products/", owner.Products.as_view()),
    path("owner/businesses/<int:pk>/campaigns/", owner.BusinessCampaigns.as_view()),
    path("owner/campaigns/<int:pk>/", owner.OwnCampaign.as_view()),
    path("owner/payments/", owner.OwnPayments.as_view()),
    path("owner/payments/<int:pk>/", owner.OwnPayment.as_view()),
    path("owner/payments/<int:pk>/checkout/", owner.Checkout.as_view()),
    path("owner/payments/<int:pk>/test/", owner.TestPayment.as_view()),
    # The site's proxy drops the last slash, so both forms work.
    re_path("^payments/payme/?$", PaymeWebhook.as_view()),
    re_path("^payments/click/?$", ClickWebhook.as_view()),
    path("admin/plans/", admin.AdminPlans.as_view()),
    path("admin/plans/<int:pk>/", admin.AdminPlan.as_view()),
    path("admin/ad-products/", admin.AdminProducts.as_view()),
    path("admin/ad-products/<int:pk>/", admin.AdminProduct.as_view()),
    path("admin/subscriptions/", admin.AdminSubscriptions.as_view()),
    path("admin/payments/", admin.AdminPayments.as_view()),
    path("admin/payments/<int:pk>/confirm/", admin.PaymentAction.as_view(), {"action": "confirm"}),
    path("admin/payments/<int:pk>/refund/", admin.PaymentAction.as_view(), {"action": "refund"}),
    path("admin/campaigns/", admin.AdminCampaigns.as_view()),
    path("admin/campaigns/<int:pk>/", admin.CampaignAction.as_view()),
]
