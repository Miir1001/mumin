import secrets

from django.conf import settings
from django.core.cache import cache
from django.utils import timezone
from django.utils.crypto import constant_time_compare
from rest_framework import serializers
from rest_framework.exceptions import APIException, PermissionDenied
from rest_framework.generics import ListAPIView
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.models import User
from apps.public import PublicView
from apps.translation import LANGUAGES

from .channels import telegram_ready
from .models import Notification
from .texts import render

LINK_LIFETIME = 15 * 60


class NotificationSerializer(serializers.ModelSerializer):
    text = serializers.SerializerMethodField()
    link = serializers.SerializerMethodField()
    is_read = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = ["id", "text", "link", "is_read", "created_at"]

    def _render(self, message) -> tuple[str, str]:
        asked = self.context["request"].query_params.get("language")
        return render(message.kind, message.data, asked if asked in LANGUAGES else message.user.language)

    def get_text(self, message) -> str:
        return self._render(message)[0]

    def get_link(self, message) -> str:
        return self._render(message)[1]

    def get_is_read(self, message) -> bool:
        return message.read_at is not None


class Notifications(ListAPIView):
    permission_classes = [IsAuthenticated]
    serializer_class = NotificationSerializer

    def get_queryset(self):
        return self.request.user.notifications.select_related("user")

    def post(self, request):
        """Marks everything as read."""
        request.user.notifications.filter(read_at=None).update(read_at=timezone.now())
        return Response(status=204)


class NoTelegram(APIException):
    status_code = 409
    default_code = "telegram_unavailable"


class Telegram(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"available": telegram_ready()})

    def post(self, request):
        """A link to the bot. Opening it connects the chat to this account."""
        if not telegram_ready():
            raise NoTelegram()
        token = secrets.token_urlsafe(24)
        cache.set(f"telegram:{token}", request.user.pk, LINK_LIFETIME)
        return Response({"url": f"https://t.me/{settings.TELEGRAM['BOT']}?start={token}"})

    def delete(self, request):
        User.objects.filter(pk=request.user.pk).update(telegram_chat_id=None)
        return Response(status=204)


class TelegramWebhook(PublicView, APIView):
    """Telegram calls this. The secret header proves that it is Telegram."""

    def post(self, request):
        given = request.headers.get("X-Telegram-Bot-Api-Secret-Token", "")
        if not telegram_ready() or not constant_time_compare(given, settings.TELEGRAM["WEBHOOK_SECRET"]):
            raise PermissionDenied()
        message = request.data.get("message") if isinstance(request.data, dict) else None
        chat = message.get("chat") if isinstance(message, dict) else None
        if not isinstance(chat, dict) or chat.get("type") != "private" or not isinstance(chat.get("id"), int):
            return Response(status=200)
        command, _, token = str(message.get("text", "")).partition(" ")
        if command == "/stop":
            User.objects.filter(telegram_chat_id=chat["id"]).update(telegram_chat_id=None)
        elif command == "/start" and (pk := cache.get(name := f"telegram:{token[:64]}")):
            cache.delete(name)
            # One chat belongs to one account.
            User.objects.filter(telegram_chat_id=chat["id"]).update(telegram_chat_id=None)
            User.objects.filter(pk=pk).update(telegram_chat_id=chat["id"])
        return Response(status=200)
