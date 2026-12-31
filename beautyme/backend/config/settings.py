import os
from pathlib import Path

import dj_database_url
from django.core.exceptions import ImproperlyConfigured

BASE_DIR = Path(__file__).resolve().parent.parent

DEBUG = os.environ.get("DJANGO_DEBUG", "0") == "1"
SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "")
if not SECRET_KEY:
    if not DEBUG:
        raise ImproperlyConfigured("DJANGO_SECRET_KEY is required when DJANGO_DEBUG is off.")
    SECRET_KEY = "development-only"

ALLOWED_HOSTS = os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")

INSTALLED_APPS = [
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.gis",
    "django.contrib.postgres",
    "rest_framework",
    "apps.accounts",
    "apps.locations",
    "apps.categories",
    "apps.businesses",
    "apps.administration",
    "apps.services",
    "apps.billing",
    "apps.analytics",
    "apps.notifications",
    "apps.appointments",
    "apps.reviews",
    "apps.customers",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"

DATABASES = {
    "default": dj_database_url.config(
        default="postgis://beautyme:beautyme@localhost:5432/beautyme", conn_max_age=60
    )
}
# Only needed where the libraries are not in a usual place.
GDAL_LIBRARY_PATH = os.environ.get("GDAL_LIBRARY_PATH")
GEOS_LIBRARY_PATH = os.environ.get("GEOS_LIBRARY_PATH")
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

LANGUAGE_CODE = "en"
TIME_ZONE = "Asia/Tashkent"
USE_TZ = True

SECURE_CONTENT_TYPE_NOSNIFF = True

AUTH_USER_MODEL = "accounts.User"
AUTH_PASSWORD_VALIDATORS = [
    {"NAME": f"django.contrib.auth.password_validation.{name}"}
    for name in ("MinimumLengthValidator", "CommonPasswordValidator",
                 "NumericPasswordValidator", "UserAttributeSimilarityValidator")
]

SESSION_COOKIE_AGE = 14 * 24 * 3600
SESSION_COOKIE_SECURE = CSRF_COOKIE_SECURE = not DEBUG
SESSION_COOKIE_SAMESITE = CSRF_COOKIE_SAMESITE = "Lax"
# The website's own addresses. Its server forwards /api/ here, so the browser's
# Origin never matches this host.
CSRF_TRUSTED_ORIGINS = os.environ.get(
    "SITE_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000" if DEBUG else ""
).split(",") if DEBUG or os.environ.get("SITE_ORIGINS") else []

# Rate limits are counted in the database so every server process shares them.
CACHES = {
    "default": {
        "BACKEND": "django.core.cache.backends.db.DatabaseCache", "LOCATION": "cache_table",
        # The default of 300 would push out rate limits that are still counting.
        "OPTIONS": {"MAX_ENTRIES": 200_000},
    }
}

# Dotted path of a function (phone, text). Without one, no code can be sent.
SMS_PROVIDER = os.environ.get("SMS_PROVIDER", "apps.notifications.sms.console" if DEBUG else "")

# Messages other than codes go out from `manage.py worker`. Without a host no email is sent.
EMAIL_HOST = os.environ.get("EMAIL_HOST", "")
EMAIL_PORT = int(os.environ.get("EMAIL_PORT", "587"))
EMAIL_HOST_USER = os.environ.get("EMAIL_USER", "")
EMAIL_HOST_PASSWORD = os.environ.get("EMAIL_PASSWORD", "")
EMAIL_USE_TLS = EMAIL_PORT == 587
EMAIL_USE_SSL = EMAIL_PORT == 465
EMAIL_TIMEOUT = 10
DEFAULT_FROM_EMAIL = os.environ.get("EMAIL_FROM", "BeautyMe <noreply@localhost>")
if DEBUG and not EMAIL_HOST:
    EMAIL_BACKEND = "django.core.mail.backends.console.EmailBackend"
# The bot's name without @, its token, and a secret Telegram repeats in every webhook call.
TELEGRAM = {name: os.environ.get(f"TELEGRAM_{name}", "") for name in ("BOT", "TOKEN", "WEBHOOK_SECRET")}

# Payment providers. One without all its keys is not offered, and its webhook refuses every call.
SITE_URL = os.environ.get("SITE_URL", CSRF_TRUSTED_ORIGINS[0] if CSRF_TRUSTED_ORIGINS else "")
PAYME = {name: os.environ.get(f"PAYME_{name}", "") for name in ("MERCHANT_ID", "KEY")}
PAYME_CHECKOUT_URL = os.environ.get("PAYME_CHECKOUT_URL", "https://checkout.paycom.uz")
CLICK = {
    name: os.environ.get(f"CLICK_{name}", "") for name in ("SERVICE_ID", "MERCHANT_ID", "SECRET_KEY")
}

MEDIA_URL = "/media/"
MEDIA_ROOT = os.environ.get("MEDIA_ROOT", BASE_DIR / "media")

REST_FRAMEWORK = {
    # Closed by default. Public views opt out with apps.public.PublicView.
    "DEFAULT_AUTHENTICATION_CLASSES": ["apps.accounts.auth.SessionAuth"],
    "DEFAULT_PERMISSION_CLASSES": ["apps.accounts.auth.IsBusinessOwner"],
    "EXCEPTION_HANDLER": "apps.errors.handle",
    # How many proxies in front of Django append to X-Forwarded-For.
    "NUM_PROXIES": int(os.environ.get("NUM_PROXIES", "1")),
    # Many phones share one address on mobile networks, so these stay generous.
    # The strict limits are per phone number.
    "DEFAULT_THROTTLE_RATES": {
        "code_ip": "30/hour", "login_ip": "100/hour", "login_phone": "15/hour", "upload": "200/hour",
        "events": "300/min", "write": "60/hour", "email": "5/hour",
    },
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PAGINATION_CLASS": "apps.businesses.pagination.PagePagination",
}
