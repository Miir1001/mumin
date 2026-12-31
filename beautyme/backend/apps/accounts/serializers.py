from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.translation import LANGUAGES

from .models import User
from .phone import PhoneField


def check_password_strength(password: str, user: User | None = None) -> None:
    try:
        validate_password(password, user)
    except DjangoValidationError as error:
        raise serializers.ValidationError(
            {"password": [serializers.ErrorDetail(e.messages[0], e.code) for e in error.error_list]}
        ) from error


class PasswordField(serializers.CharField):
    def __init__(self, **kwargs):
        super().__init__(max_length=128, trim_whitespace=False, write_only=True, **kwargs)


class CodeField(serializers.RegexField):
    default_error_messages = {"invalid": "Wrong code."}

    def __init__(self, **kwargs):
        super().__init__(r"^\d{6}$", **kwargs)


class RegistrationDetails(serializers.Serializer):
    full_name = serializers.CharField(min_length=2, max_length=120)
    phone = PhoneField()
    password = PasswordField()
    language = serializers.ChoiceField(LANGUAGES, default="uz")

    def validate(self, attrs):
        check_password_strength(
            attrs["password"], User(full_name=attrs["full_name"], phone_number=attrs["phone"])
        )
        return attrs


class Registration(RegistrationDetails):
    code = CodeField()


class ResetRequest(serializers.Serializer):
    phone = PhoneField()
    language = serializers.ChoiceField(LANGUAGES, default="uz")


class PasswordReset(serializers.Serializer):
    phone = PhoneField()
    password = PasswordField()
    code = CodeField()

    def validate(self, attrs):
        check_password_strength(attrs["password"], User(phone_number=attrs["phone"]))
        return attrs


class Credentials(serializers.Serializer):
    phone = PhoneField()
    password = PasswordField()
    # Only the Super Admin needs this.
    otp = serializers.CharField(max_length=6, required=False, allow_blank=True, default="")


class AccountDetails(serializers.ModelSerializer):
    full_name = serializers.CharField(min_length=2, max_length=120)

    class Meta:
        model = User
        fields = ["full_name", "email", "language", "notify_sms", "notify_email"]

    def update(self, user, data):
        if data.get("email", user.email) != user.email:
            user.email_verified_at = None
        return super().update(user, data)


class PasswordChange(serializers.Serializer):
    current = PasswordField()
    password = PasswordField()


class UserSerializer(serializers.ModelSerializer):
    email_verified = serializers.SerializerMethodField()
    telegram_connected = serializers.SerializerMethodField()
    unread = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = ["full_name", "phone_number", "email", "role", "language", "notify_sms",
                  "notify_email", "email_verified", "telegram_connected", "unread"]

    def get_email_verified(self, user) -> bool:
        return user.email_verified_at is not None

    def get_telegram_connected(self, user) -> bool:
        return user.telegram_chat_id is not None

    def get_unread(self, user) -> int:
        return user.notifications.filter(read_at=None).count()
