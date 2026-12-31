from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.db import models
from django.db.models import Q

from apps.translation import LANGUAGES


class UserManager(BaseUserManager):
    # The only public ways in. The role is fixed here, never read from a request.
    def create_owner(self, **details):
        return self._create(role=User.Role.BUSINESS_OWNER, **details)

    def create_customer(self, **details):
        return self._create(role=User.Role.CUSTOMER, **details)

    def _create(self, *, password, **details):
        user = self.model(**details)
        user.set_password(password)
        user.save(using=self._db)
        return user


class User(AbstractBaseUser):
    class Role(models.TextChoices):
        SUPER_ADMIN = "SUPER_ADMIN"
        BUSINESS_OWNER = "BUSINESS_OWNER"
        CUSTOMER = "CUSTOMER"

    full_name = models.CharField(max_length=120)
    phone_number = models.CharField(max_length=13, unique=True, help_text="+998XXXXXXXXX")
    email = models.EmailField(blank=True)
    role = models.CharField(max_length=14, choices=Role, default=Role.CUSTOMER)
    phone_verified_at = models.DateTimeField(null=True, blank=True)
    email_verified_at = models.DateTimeField(null=True, blank=True)
    # For messages. The site itself takes its language from the address.
    language = models.CharField(max_length=2, choices=[(code, code) for code in LANGUAGES], default="uz")
    notify_sms = models.BooleanField(default=True)
    notify_email = models.BooleanField(default=True)
    telegram_chat_id = models.BigIntegerField(null=True, blank=True, unique=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    objects = UserManager()

    USERNAME_FIELD = "phone_number"
    REQUIRED_FIELDS = ["full_name"]

    class Meta:
        constraints = [
            # The founder account is unique even if code elsewhere goes wrong.
            models.UniqueConstraint(
                fields=["role"], condition=Q(role="SUPER_ADMIN"), name="only_one_super_admin"
            )
        ]

    def __str__(self) -> str:
        return self.full_name


class SecondFactor(models.Model):
    """The authenticator app of the Super Admin."""

    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="second_factor")
    secret = models.CharField(max_length=64)
    # The 30-second step of the newest accepted code, so a code works only once.
    last_step = models.PositiveBigIntegerField(default=0)


class PhoneVerification(models.Model):
    """One SMS code. Only a keyed hash is stored."""

    class Purpose(models.TextChoices):
        REGISTER = "REGISTER"
        RESET = "RESET"

    phone_number = models.CharField(max_length=13)
    purpose = models.CharField(max_length=8, choices=Purpose)
    code_hash = models.CharField(max_length=64)
    attempts = models.PositiveSmallIntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    consumed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [models.Index(fields=["phone_number", "-created_at"])]
