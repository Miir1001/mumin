"""Click SHOP API: Prepare (action 0) and Complete (action 1), sent as signed forms."""

import hashlib
import hmac
from decimal import Decimal, InvalidOperation

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.public import PublicView

from .models import Payment, ProviderTransaction
from .payments import BillingConflict, confirm, is_payable, lock_payment

State = ProviderTransaction.State
CLICK = Payment.Provider.CLICK

OK, BAD_SIGN, BAD_AMOUNT, BAD_ACTION = 0, -1, -2, -3
ALREADY_PAID, NO_ORDER, NO_TRANSACTION, BAD_REQUEST, CANCELLED = -4, -5, -6, -8, -9

NOTES = {
    OK: "Success", BAD_SIGN: "SIGN CHECK FAILED!", BAD_AMOUNT: "Incorrect parameter amount",
    BAD_ACTION: "Action not found", ALREADY_PAID: "Already paid", NO_ORDER: "Order does not exist",
    NO_TRANSACTION: "Transaction does not exist", BAD_REQUEST: "Error in request from click",
    CANCELLED: "Transaction cancelled",
}


def signature(data: dict) -> str:
    secret = settings.CLICK["SECRET_KEY"]
    parts = [data["click_trans_id"], data["service_id"], secret, data["merchant_trans_id"]]
    if data["action"] == "1":
        parts.append(data["merchant_prepare_id"])
    parts += [data["amount"], data["action"], data["sign_time"]]
    # MD5 is what the protocol prescribes.
    return hashlib.md5("".join(parts).encode(), usedforsecurity=False).hexdigest()


def _number(value: str) -> int | None:
    return int(value) if value.isascii() and value.isdigit() and len(value) < 19 else None


class ClickWebhook(PublicView, APIView):
    """One address for both steps. Always answers 200 with an error code."""

    parser_classes = [FormParser, MultiPartParser, JSONParser]

    def post(self, request):
        names = ("click_trans_id", "service_id", "merchant_trans_id", "merchant_prepare_id",
                 "amount", "action", "error", "sign_time", "sign_string")
        source = request.data if hasattr(request.data, "get") else {}
        data = {name: str(source.get(name, "")) for name in names}
        code, prepared = self.answer(data)
        id_name = "merchant_confirm_id" if data["action"] == "1" else "merchant_prepare_id"
        return Response({
            "click_trans_id": data["click_trans_id"], "merchant_trans_id": data["merchant_trans_id"],
            id_name: prepared, "error": code, "error_note": NOTES[code],
        })

    def answer(self, data: dict) -> tuple[int, int | None]:
        if not all(settings.CLICK.values()) or data["service_id"] != settings.CLICK["SERVICE_ID"]:
            return BAD_SIGN, None
        if not hmac.compare_digest(signature(data).encode(), data["sign_string"].encode()):
            return BAD_SIGN, None
        if data["action"] not in ("0", "1"):
            return BAD_ACTION, None
        try:
            amount = Decimal(data["amount"])
        except InvalidOperation:
            return BAD_REQUEST, None
        with transaction.atomic():
            try:
                payment = lock_payment(_number(data["merchant_trans_id"]) or 0)
            except Payment.DoesNotExist:
                return NO_ORDER, None
            if amount != payment.amount:
                return BAD_AMOUNT, None
            step = self.prepare if data["action"] == "0" else self.complete
            return step(data, payment)

    def prepare(self, data, payment) -> tuple[int, int | None]:
        row = ProviderTransaction.objects.filter(
            provider=CLICK, external_id=data["click_trans_id"]
        ).first()
        if payment.status == Payment.Status.PAID:
            return ALREADY_PAID, None
        if not is_payable(payment) or (row and (row.payment_id != payment.pk or row.state != State.CREATED)):
            return CANCELLED, None
        row = row or ProviderTransaction.objects.create(
            payment=payment, provider=CLICK, external_id=data["click_trans_id"][:64]
        )
        return OK, row.pk

    def complete(self, data, payment) -> tuple[int, int | None]:
        row = ProviderTransaction.objects.filter(
            pk=_number(data["merchant_prepare_id"]), provider=CLICK, payment=payment,
            external_id=data["click_trans_id"],
        ).first()
        if row is None:
            return NO_TRANSACTION, None
        if row.state == State.PERFORMED:
            return ALREADY_PAID, row.pk
        if row.state != State.CREATED:
            return CANCELLED, row.pk
        paid = data["error"] in ("", "0")
        if paid:
            try:
                confirm(payment.pk, CLICK)
            except BillingConflict:
                paid = False
        row.state = State.PERFORMED if paid else State.CANCELLED
        if paid:
            row.performed_at = timezone.now()
        else:
            # Click could not take the money, or the order can no longer be paid.
            row.cancelled_at = timezone.now()
        row.save()
        return (OK if paid else CANCELLED), row.pk
