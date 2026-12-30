import time

import pyotp
from django.conf import settings
from django.db import transaction
from django.utils.crypto import constant_time_compare
from rest_framework.exceptions import ValidationError

from .models import SecondFactor, User

STEP = 30


@transaction.atomic
def check_second_factor(user: User, code: str) -> None:
    """Raises unless the code is current and has not been used before."""
    # create_super_admin --simple makes such an account, for a development copy only.
    if settings.DEBUG and not SecondFactor.objects.filter(user=user).exists():
        return
    if not code:
        raise ValidationError({"otp": "Enter the code."}, code="otp_required")
    factor = SecondFactor.objects.select_for_update().filter(user=user).first()
    if factor is not None:
        totp = pyotp.TOTP(factor.secret)
        now = int(time.time()) // STEP
        for step in (now - 1, now, now + 1):  # Phone clocks drift a little.
            if step > factor.last_step and constant_time_compare(totp.generate_otp(step), code):
                factor.last_step = step
                factor.save(update_fields=["last_step"])
                return
    raise ValidationError({"otp": "Wrong code."}, code="otp_wrong")
