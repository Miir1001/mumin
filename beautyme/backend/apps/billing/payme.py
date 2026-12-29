"""Payme Merchant API: JSON-RPC calls from Payme. Amounts are in tiyin, times in milliseconds."""

import base64
import hmac
import json
from datetime import UTC, datetime, timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.public import PublicView

from .models import Payment, ProviderTransaction
from .payments import BillingConflict, confirm, is_payable, lock_payment, refund

State = ProviderTransaction.State
PAYME = Payment.Provider.PAYME
LIFETIME = timedelta(hours=12)
TIMED_OUT = 4

STATES = {State.CREATED: 1, State.PERFORMED: 2, State.CANCELLED: -1, State.REFUNDED: -2}


class PaymeError(Exception):
    def __init__(self, code: int, text: str, data: str | None = None):
        self.code, self.text, self.data = code, text, data


def signed(request) -> bool:
    key = settings.PAYME["KEY"]
    scheme, _, credentials = request.headers.get("Authorization", "").partition(" ")
    try:
        login, _, password = base64.b64decode(credentials, validate=True).decode().partition(":")
    except ValueError:
        return False
    return bool(key) and scheme == "Basic" and login == "Paycom" and hmac.compare_digest(
        password.encode(), key.encode()
    )


def ms(moment) -> int:
    return int(moment.timestamp() * 1000) if moment else 0


def _payment(params: dict) -> Payment:
    """The invoice a call is about, if it can be paid with this amount."""
    order = str((params.get("account") or {}).get("order_id", ""))
    try:
        payment = lock_payment(int(order) if order.isascii() and order.isdigit() and len(order) < 19 else 0)
    except Payment.DoesNotExist as error:
        raise PaymeError(-31050, "Order not found", "order_id") from error
    if not is_payable(payment):
        raise PaymeError(-31051, "Order cannot be paid", "order_id")
    if params.get("amount") != payment.amount * 100:
        raise PaymeError(-31001, "Wrong amount")
    return payment


def _transaction(params: dict) -> ProviderTransaction | None:
    same = ProviderTransaction.objects.filter(provider=PAYME, external_id=str(params.get("id", "")))
    row = same.first()
    if row:
        lock_payment(row.payment_id)
        row.refresh_from_db()
    return row


def _known(params: dict) -> ProviderTransaction:
    found = _transaction(params)
    if found is None:
        raise PaymeError(-31003, "Transaction not found")
    return found


def _cancel(row: ProviderTransaction, state: str, reason: int | None) -> None:
    row.state, row.reason, row.cancelled_at = state, reason, timezone.now()
    row.save()


def _drop_if_late(row: ProviderTransaction) -> None:
    if row.created_at < timezone.now() - LIFETIME:
        _cancel(row, State.CANCELLED, TIMED_OUT)
        raise PaymeError(-31008, "Transaction timed out")


def _view(row: ProviderTransaction) -> dict:
    return {
        "create_time": ms(row.created_at), "perform_time": ms(row.performed_at),
        "cancel_time": ms(row.cancelled_at), "transaction": str(row.pk),
        "state": STATES[row.state], "reason": row.reason,
    }


def check_perform(params: dict) -> dict:
    _payment(params)
    return {"allow": True}


def create(params: dict) -> dict:
    row = _transaction(params)
    if row is None:
        payment = _payment(params)
        for other in payment.transactions.filter(provider=PAYME, state=State.CREATED):
            if other.created_at > timezone.now() - LIFETIME:
                raise PaymeError(-31052, "Another transaction is in progress", "order_id")
            _cancel(other, State.CANCELLED, TIMED_OUT)
        if not params.get("id") or not isinstance(params.get("time"), int):
            raise PaymeError(-32600, "Invalid request")
        row = ProviderTransaction.objects.create(
            payment=payment, provider=PAYME, external_id=str(params["id"])[:64],
            external_time=params["time"],
        )
    elif row.state != State.CREATED:
        raise PaymeError(-31008, "Transaction is closed")
    else:
        _drop_if_late(row)
    view = _view(row)
    return {key: view[key] for key in ("create_time", "transaction", "state")}


def perform(params: dict) -> dict:
    row = _known(params)
    if row.state == State.CREATED:
        _drop_if_late(row)
        try:
            confirm(row.payment_id, PAYME)
        except BillingConflict as error:
            raise PaymeError(-31008, "Order cannot be paid") from error
        row.state, row.performed_at = State.PERFORMED, timezone.now()
        row.save()
    elif row.state != State.PERFORMED:
        raise PaymeError(-31008, "Transaction is closed")
    view = _view(row)
    return {key: view[key] for key in ("perform_time", "transaction", "state")}


def cancel(params: dict) -> dict:
    row = _known(params)
    reason = params.get("reason")
    if row.state == State.CREATED:
        _cancel(row, State.CANCELLED, reason)
    elif row.state == State.PERFORMED:
        try:
            refund(row.payment_id, "Payme")
        except BillingConflict as error:
            raise PaymeError(-31007, "The order was already used") from error
        _cancel(row, State.REFUNDED, reason)
    view = _view(row)
    return {key: view[key] for key in ("cancel_time", "transaction", "state")}


def check(params: dict) -> dict:
    return _view(_known(params))


def statement(params: dict) -> dict:
    try:
        start, end = int(params["from"]), int(params["to"])
        datetime.fromtimestamp(end / 1000, UTC)
    except (KeyError, TypeError, ValueError, OverflowError, OSError) as error:
        raise PaymeError(-32600, "Invalid request") from error
    rows = ProviderTransaction.objects.filter(
        provider=PAYME, external_time__gte=start, external_time__lte=end
    ).select_related("payment").order_by("external_time")
    return {"transactions": [{
        "id": row.external_id, "time": row.external_time, "amount": row.payment.amount * 100,
        "account": {"order_id": str(row.payment_id)}, **_view(row),
    } for row in rows]}


METHODS = {
    "CheckPerformTransaction": check_perform, "CreateTransaction": create,
    "PerformTransaction": perform, "CancelTransaction": cancel,
    "CheckTransaction": check, "GetStatement": statement,
}


class PaymeWebhook(PublicView, APIView):
    """Always answers 200, as the protocol asks. Problems are in the body."""

    def post(self, request):
        number = None
        try:
            if not signed(request):
                raise PaymeError(-32504, "Not authorized")
            try:
                call = json.loads(request.body)
                number, params = call.get("id"), call.get("params") or {}
                method = METHODS.get(call.get("method"))
            except (ValueError, AttributeError) as error:
                raise PaymeError(-32700, "Could not read the request") from error
            if method is None:
                raise PaymeError(-32601, "Method not found")
            if not isinstance(params, dict) or not isinstance(params.get("account") or {}, dict):
                raise PaymeError(-32600, "Invalid request")
            with transaction.atomic():
                # Caught inside, so that a transaction closed for being late stays closed.
                try:
                    answer = {"result": method(params)}
                except PaymeError as error:
                    answer = self.problem(error)
        except PaymeError as error:
            answer = self.problem(error)
        return Response({"jsonrpc": "2.0", "id": number, **answer})

    @staticmethod
    def problem(error: PaymeError) -> dict:
        message = {language: error.text for language in ("uz", "ru", "en")}
        return {"error": {"code": error.code, "message": message, "data": error.data}}
