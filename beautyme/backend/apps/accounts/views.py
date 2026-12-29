from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.debug import sensitive_variables
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth import CodeIpThrottle, LoginIpThrottle, LoginPhoneThrottle
from .codes import RESEND_AFTER, issue_code, use_code
from .models import PhoneVerification, User
from .serializers import (
    Credentials,
    PasswordReset,
    Registration,
    RegistrationDetails,
    ResetRequest,
    UserSerializer,
)

Purpose = PhoneVerification.Purpose


class AccountView(APIView):
    permission_classes = [AllowAny]

    def valid(self, serializer_class) -> dict:
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def signed_in(self, user: User, status: int = 200) -> Response:
        login(self.request._request, user)
        return Response({"user": UserSerializer(user).data}, status=status)


def code_sent() -> Response:
    return Response({
        "resend_after": int(RESEND_AFTER.total_seconds()),
        # Tells the form to point developers at the backend log.
        "test_mode": settings.DEBUG and settings.SMS_PROVIDER.endswith(".console"),
    }, status=202)


@method_decorator([ensure_csrf_cookie, never_cache], name="dispatch")
class Session(AccountView):
    """Who is signed in. Also hands out the CSRF cookie."""

    def get(self, request):
        user = request.user if request.user.is_authenticated else None
        return Response({"user": user and UserSerializer(user).data})


class RegistrationCode(AccountView):
    """Checks the details, then texts a code. Says nothing about existing accounts."""

    throttle_classes = [CodeIpThrottle]

    def post(self, request):
        details = self.valid(RegistrationDetails)
        issue_code(details["phone"], Purpose.REGISTER, details["language"])
        return code_sent()


class Register(AccountView):
    throttle_classes = [LoginIpThrottle]

    @sensitive_variables()
    def post(self, request):
        details = self.valid(Registration)
        use_code(details["phone"], Purpose.REGISTER, details["code"])
        try:
            with transaction.atomic():
                user = User.objects.create_owner(
                    phone_number=details["phone"], full_name=details["full_name"],
                    password=details["password"], phone_verified_at=timezone.now(),
                )
        except IntegrityError as error:
            # Safe to say now: the code proved the number is theirs.
            raise ValidationError({"phone": "Already registered."}, code="phone_taken") from error
        return self.signed_in(user, 201)


class Login(AccountView):
    throttle_classes = [LoginIpThrottle, LoginPhoneThrottle]

    @sensitive_variables()
    def post(self, request):
        details = self.valid(Credentials)
        user = authenticate(request, username=details["phone"], password=details["password"])
        if user is None:
            raise ValidationError({"password": "Wrong phone or password."}, code="wrong_credentials")
        return self.signed_in(user)


class Logout(AccountView):
    def post(self, request):
        logout(request._request)
        return Response(status=204)


class ResetCode(AccountView):
    throttle_classes = [CodeIpThrottle]

    def post(self, request):
        details = self.valid(ResetRequest)
        exists = User.objects.filter(phone_number=details["phone"], is_active=True).exists()
        issue_code(details["phone"], Purpose.RESET, details["language"], deliver=exists)
        return code_sent()


class ResetPassword(AccountView):
    """Sets a new password. Every other session of the account ends."""

    throttle_classes = [LoginIpThrottle]

    @sensitive_variables()
    def post(self, request):
        details = self.valid(PasswordReset)
        use_code(details["phone"], Purpose.RESET, details["code"])
        user = User.objects.filter(phone_number=details["phone"], is_active=True).first()
        if user is None:
            raise ValidationError({"code": "Request a new code."}, code="code_expired")
        user.set_password(details["password"])
        user.save(update_fields=["password", "updated_at"])
        return self.signed_in(user)
