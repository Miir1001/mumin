"""Which providers are connected, and where each takes the customer to pay."""

from base64 import b64encode
from urllib.parse import urlencode

from django.conf import settings

from .models import Payment

Provider = Payment.Provider


def providers() -> list[str]:
    connected = []
    if settings.PAYME["MERCHANT_ID"] and settings.PAYME["KEY"]:
        connected.append(Provider.PAYME)
    if all(settings.CLICK.values()):
        connected.append(Provider.CLICK)
    if settings.DEBUG:
        connected.append(Provider.TEST)
    return connected


def checkout_url(payment: Payment, provider: str, language: str) -> str:
    """The provider's own page. Coming back from it proves nothing: the webhook does."""
    prefix = "" if language == "uz" else f"/{language}"
    back = f"{settings.SITE_URL}{prefix}/business/payments/{payment.pk}?returned=1"
    if provider == Provider.PAYME:
        fields = f"m={settings.PAYME['MERCHANT_ID']};ac.order_id={payment.pk};a={payment.amount * 100}"
        fields += f";l={language};c={back}"
        return f"{settings.PAYME_CHECKOUT_URL}/{b64encode(fields.encode()).decode()}"
    query = urlencode({
        "service_id": settings.CLICK["SERVICE_ID"], "merchant_id": settings.CLICK["MERCHANT_ID"],
        "amount": payment.amount, "transaction_param": payment.pk, "return_url": back,
    })
    return f"https://my.click.uz/services/pay?{query}"
