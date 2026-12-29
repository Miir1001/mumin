from rest_framework.authentication import SessionAuthentication
from rest_framework.permissions import BasePermission
from rest_framework.throttling import SimpleRateThrottle

from .models import User
from .phone import normalize_phone


class SessionAuth(SessionAuthentication):
    """Session cookie login. Also checks CSRF for visitors who are signed out,
    which DRF skips, so login and registration are covered."""

    def authenticate(self, request):
        self.enforce_csrf(request)
        user = getattr(request._request, "user", None)
        return (user, None) if user and user.is_authenticated and user.is_active else None

    def authenticate_header(self, request):
        return "Session"  # Makes DRF answer 401, not 403, when signed out.


class IsBusinessOwner(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and user.role == User.Role.BUSINESS_OWNER
            and user.phone_verified_at
        )


class IsCustomer(BasePermission):
    """Books, reviews and saves. Owners may too, elsewhere: one phone has one account."""

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user and user.is_authenticated and user.phone_verified_at
            and user.role in (User.Role.CUSTOMER, User.Role.BUSINESS_OWNER)
        )


class IsSuperAdmin(BasePermission):
    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.role == User.Role.SUPER_ADMIN)


class CanManageBusinesses(IsBusinessOwner):
    """Owners and the Super Admin. Which businesses, Business.objects.managed_by() decides."""

    def has_permission(self, request, view):
        return super().has_permission(request, view) or IsSuperAdmin().has_permission(request, view)


class IpThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": self.get_ident(request)}


class CodeIpThrottle(IpThrottle):
    scope = "code_ip"


class LoginIpThrottle(IpThrottle):
    scope = "login_ip"


class LoginPhoneThrottle(SimpleRateThrottle):
    scope = "login_phone"

    def get_cache_key(self, request, view):
        phone = normalize_phone(str(request.data.get("phone", "")))
        return phone and self.cache_format % {"scope": self.scope, "ident": phone}


class UserThrottle(SimpleRateThrottle):
    def get_cache_key(self, request, view):
        return self.cache_format % {"scope": self.scope, "ident": request.user.pk}


class UploadThrottle(UserThrottle):
    scope = "upload"


class WriteThrottle(UserThrottle):
    """Bookings, reviews and reports of one account."""

    scope = "write"

    def allow_request(self, request, view):
        return request.method == "GET" or super().allow_request(request, view)


class EmailThrottle(UserThrottle):
    scope = "email"
