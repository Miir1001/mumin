import getpass
import os

import pyotp
from django.conf import settings
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone

from apps.accounts.models import SecondFactor, User
from apps.accounts.phone import normalize_phone

MIN_LENGTH = 12


class Command(BaseCommand):
    help = (
        "Creates the founder's Super Admin account. Run it on the server: no web request can. "
        "Asks for the password, or reads SUPER_ADMIN_PASSWORD."
    )

    def add_arguments(self, parser):
        parser.add_argument("--phone", required=True)
        parser.add_argument("--name", default="")
        parser.add_argument(
            "--reset", action="store_true",
            help="Set a new password and authenticator for the existing account.",
        )

        parser.add_argument(
            "--simple", action="store_true",
            help="Development only: any password and no authenticator.",
        )

    @transaction.atomic
    def handle(self, *, phone, name, reset, simple, **options):
        if simple and not settings.DEBUG:
            raise CommandError("--simple works only in development.")
        number = normalize_phone(phone)
        if number is None:
            raise CommandError("Enter a phone number in Uzbekistan.")
        user = User.objects.filter(role=User.Role.SUPER_ADMIN).first()
        if reset:
            if user is None or user.phone_number != number:
                raise CommandError("The Super Admin does not have this phone number.")
        elif user is not None:
            raise CommandError("A Super Admin already exists. Use --reset to change the login.")
        elif User.objects.filter(phone_number=number).exists():
            raise CommandError("This number already belongs to an owner account.")
        elif not name.strip():
            raise CommandError("--name is required.")
        else:
            user = User(
                phone_number=number, full_name=name.strip(), role=User.Role.SUPER_ADMIN,
                phone_verified_at=timezone.now(),
            )

        password = os.environ.get("SUPER_ADMIN_PASSWORD") or getpass.getpass("Password: ")
        if not password:
            raise CommandError("A password is required.")
        if not simple:
            try:
                validate_password(password, user)
            except ValidationError as error:
                raise CommandError(" ".join(error.messages)) from error
            if len(password) < MIN_LENGTH:
                raise CommandError(f"Use at least {MIN_LENGTH} characters.")

        user.is_active = True
        user.set_password(password)  # Also ends every open session.
        user.save()
        if simple:
            SecondFactor.objects.filter(user=user).delete()
            self.stdout.write("Ready, for development only. Sign in at /admin/login.")
            return
        secret = pyotp.random_base32()
        SecondFactor.objects.update_or_create(
            user=user, defaults={"secret": secret, "last_step": 0}
        )
        uri = pyotp.TOTP(secret).provisioning_uri(name=number, issuer_name="BeautyMe")
        self.stdout.write(
            f"Ready. Add this key to an authenticator app now; it is not shown again:\n"
            f"  Key: {secret}\n  Link: {uri}\nThen sign in at /admin/login."
        )
