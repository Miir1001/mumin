from django.conf import settings
from django.contrib.auth import authenticate, login, logout, update_session_auth_hash
from django.db import IntegrityError, transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.views.decorators.cache import never_cache
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.debug import sensitive_variables
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .auth import CodeIpThrottle, EmailThrottle, LoginIpThrottle, LoginPhoneThrottle
from .codes import RESEND_AFTER, issue_code, use_code
from .email import confirm_email, send_confirmation
from .models import PhoneVerification, User
from .second_factor import check_second_factor
from .serializers import (
    AccountDetails,
    Credentials,
    PasswordChange,
    PasswordReset,
    Registration,
    RegistrationDetails,
    ResetRequest,
    UserSerializer,
    check_password_strength,
)

Purpose = PhoneVerification.Purpose
ADMIN_SESSION = 12 * 3600


class AccountView(APIView):
    permission_classes = [AllowAny]

    def valid(self, serializer_class) -> dict:
        serializer = serializer_class(data=self.request.data)
        serializer.is_valid(raise_exception=True)
        return serializer.validated_data

    def signed_in(self, user: User, status: int = 200) -> Response:
        login(self.request._request, user)
        if user.role == User.Role.SUPER_ADMIN:
            self.request._request.session.set_expiry(ADMIN_SESSION)
        return Response({"user": UserSerializer(user).data}, status=status)


def code_sent(code: str = "") -> Response:
    # The console provider refuses to run outside development.
    test_mode = settings.DEBUG and settings.SMS_PROVIDER.endswith(".console")
    return Response({
        "resend_after": int(RESEND_AFTER.total_seconds()),
        "test_mode": test_mode,
        **({"test_code": code} if test_mode and code else {}),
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
        return code_sent(issue_code(details["phone"], Purpose.REGISTER, details["language"]))


class Register(AccountView):
    """`create` decides the role, and only urls.py sets it."""

    throttle_classes = [LoginIpThrottle]
    create = None

    @sensitive_variables()
    def post(self, request):
        details = self.valid(Registration)
        use_code(details["phone"], Purpose.REGISTER, details["code"])
        try:
            with transaction.atomic():
                user = getattr(User.objects, self.create)(
                    phone_number=details["phone"], full_name=details["full_name"],
                    password=details["password"], phone_verified_at=timezone.now(),
                    language=details["language"],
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
        if user.role == User.Role.SUPER_ADMIN:
            check_second_factor(user, details["otp"])
        return self.signed_in(user)


class Logout(AccountView):
    def post(self, request):
        logout(request._request)
        return Response(status=204)


def resettable(phone: str):
    """The Super Admin resets on the server: an SMS must not replace the second factor."""
    return User.objects.filter(phone_number=phone, is_active=True).exclude(
        role=User.Role.SUPER_ADMIN
    )


class ResetCode(AccountView):
    throttle_classes = [CodeIpThrottle]

    def post(self, request):
        details = self.valid(ResetRequest)
        exists = resettable(details["phone"]).exists()
        issue_code(details["phone"], Purpose.RESET, details["language"], deliver=exists)
        return code_sent()


class ResetPassword(AccountView):
    """Sets a new password. Every other session of the account ends."""

    throttle_classes = [LoginIpThrottle]

    @sensitive_variables()
    def post(self, request):
        details = self.valid(PasswordReset)
        use_code(details["phone"], Purpose.RESET, details["code"])
        user = resettable(details["phone"]).first()
        if user is None:
            raise ValidationError({"code": "Request a new code."}, code="code_expired")
        user.set_password(details["password"])
        user.save(update_fields=["password", "updated_at"])
        return self.signed_in(user)


class BecomeOwner(AccountView):
    """A customer who also has a business. Works in this direction only."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        User.objects.filter(pk=request.user.pk, role=User.Role.CUSTOMER).update(
            role=User.Role.BUSINESS_OWNER
        )
        return Response({"user": UserSerializer(User.objects.get(pk=request.user.pk)).data})


class EmailLink(AccountView):
    """Sends a link that proves the address belongs to this person."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [EmailThrottle]

    def post(self, request):
        if not request.user.email:
            raise ValidationError({"email": "Add an address first."}, code="required")
        send_confirmation(request.user)
        return Response(status=204)


class ConfirmEmail(AccountView):
    """Opened from the email, perhaps on another device, so the link alone is enough."""

    throttle_classes = [LoginIpThrottle]

    def post(self, request):
        if not confirm_email(str(request.data.get("token", ""))):
            raise ValidationError({"token": "Old or wrong link."}, code="link_expired")
        return Response(status=204)


class Account(AccountView):
    permission_classes = [IsAuthenticated]

    def patch(self, request):
        serializer = AccountDetails(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"user": UserSerializer(request.user).data})


class ChangePassword(AccountView):
    """Needs the current password. Every other session of the account ends."""

    permission_classes = [IsAuthenticated]
    throttle_classes = [LoginIpThrottle]

    @sensitive_variables()
    def post(self, request):
        details = self.valid(PasswordChange)
        user = User.objects.get(pk=request.user.pk)
        if not user.check_password(details["current"]):
            raise ValidationError({"current": "Wrong password."}, code="wrong_password")
        check_password_strength(details["password"], user)
        user.set_password(details["password"])
        user.save(update_fields=["password", "updated_at"])
        update_session_auth_hash(request._request, user)
        return Response({"user": UserSerializer(user).data})
