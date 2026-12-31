import re
from datetime import timedelta
from unittest.mock import patch

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.test import Client, TestCase, override_settings

from apps.accounts.models import PhoneVerification, User

PHONE = "+998901234567"
DETAILS = {"full_name": "Malika Karimova", "phone": "90 123 45 67", "password": "tulip-garden-42"}


class SmsTestCase(TestCase):
    """Collects messages instead of sending them."""

    def setUp(self):
        cache.clear()
        self.sent = []
        patcher = patch("apps.accounts.codes.send_sms", lambda phone, text: self.sent.append((phone, text)))
        patcher.start()
        self.addCleanup(patcher.stop)

    def post(self, path, data=None, status=200, client=None):
        response = (client or self.client).post(
            f"/api/v1/{path}/", data or {}, content_type="application/json"
        )
        self.assertEqual(response.status_code, status, response.content)
        return response.json() if response.content else None

    def last_code(self):
        return re.search(r"\d{6}", self.sent[-1][1]).group()

    def later(self, **delta):
        """Moves every issued code into the past."""
        for row in PhoneVerification.objects.all():
            PhoneVerification.objects.filter(pk=row.pk).update(
                created_at=row.created_at - timedelta(**delta), expires_at=row.expires_at - timedelta(**delta)
            )

    def register(self, client=None, **changes):
        details = {**DETAILS, **changes}
        self.post("auth/register/code", details, 202, client)
        return self.post("auth/register", {**details, "code": self.last_code()}, 201, client)


class RegistrationTests(SmsTestCase):
    def test_code_then_account_then_signed_in(self):
        self.post("auth/register/code", DETAILS, 202)
        self.assertEqual(self.sent[0][0], PHONE)
        self.assertFalse(User.objects.exists())
        self.assertNotIn(self.last_code(), PhoneVerification.objects.get().code_hash)
        self.post("auth/register", {**DETAILS, "code": self.last_code()}, 201)
        user = User.objects.get()
        self.assertEqual((user.role, user.phone_number), ("BUSINESS_OWNER", PHONE))
        self.assertIsNotNone(user.phone_verified_at)
        self.assertNotIn(DETAILS["password"], user.password)
        self.assertEqual(self.client.get("/api/v1/auth/session/").json()["user"]["phone_number"], PHONE)

    def test_code_is_shown_only_in_test_mode(self):
        console, real = "apps.notifications.sms.console", "provider.send"
        for debug, provider, shown in ((True, console, True), (False, console, False), (True, real, False)):
            with self.subTest(debug=debug, provider=provider), self.settings(DEBUG=debug, SMS_PROVIDER=provider):
                self.assertEqual(self.post("auth/register/code", DETAILS, 202).get("test_code"),
                                 self.last_code() if shown else None)
            self.later(minutes=2)
        with self.settings(DEBUG=True, SMS_PROVIDER=console):
            self.register(phone="901234568")
            self.later(minutes=2)
            self.assertNotIn("test_code", self.post("auth/password/code", {"phone": "901234568"}, 202))

    def test_role_in_the_request_is_ignored(self):
        self.register(role="SUPER_ADMIN", is_active=False, phone_verified_at=None)
        self.assertEqual(User.objects.get().role, "BUSINESS_OWNER")

    def test_only_one_super_admin_can_exist(self):
        User.objects.create(full_name="A", phone_number="+998900000001", role="SUPER_ADMIN")
        with self.assertRaises(IntegrityError), transaction.atomic():
            User.objects.create(full_name="B", phone_number="+998900000002", role="SUPER_ADMIN")

    def test_bad_details_send_nothing(self):
        for change, code in (
            ({"phone": "+1 202 555 0100"}, "invalid_phone"), ({"password": "12345678"}, "password_too_common"),
            ({"password": "short1"}, "password_too_short"), ({"full_name": ""}, "blank"),
        ):
            errors = self.post("auth/register/code", {**DETAILS, **change}, 400)["errors"]
            self.assertIn(code, [e["code"] for e in errors])
        self.assertEqual(self.sent, [])

    def test_wrong_code_is_limited_to_five_guesses(self):
        self.post("auth/register/code", DETAILS, 202)
        wrong = f"{(int(self.last_code()) + 1) % 1_000_000:06d}"
        for _ in range(5):
            errors = self.post("auth/register", {**DETAILS, "code": wrong}, 400)["errors"]
            self.assertEqual(errors[0]["code"], "code_wrong")
        errors = self.post("auth/register", {**DETAILS, "code": self.last_code()}, 400)["errors"]
        self.assertEqual(errors[0]["code"], "code_expired")
        self.assertFalse(User.objects.exists())

    def test_code_expires_and_works_once(self):
        self.post("auth/register/code", DETAILS, 202)
        self.later(minutes=6)
        self.post("auth/register", {**DETAILS, "code": self.last_code()}, 400)
        self.register()
        errors = self.post("auth/register", {**DETAILS, "code": self.last_code()}, 400)["errors"]
        self.assertEqual(errors[0]["code"], "code_expired")

    def test_reset_code_cannot_register(self):
        self.register()
        self.later(minutes=2)
        self.post("auth/password/code", {"phone": PHONE}, 202)
        self.post("auth/register", {**DETAILS, "code": self.last_code()}, 400)

    def test_resend_and_daily_limits(self):
        self.post("auth/register/code", DETAILS, 202)
        early = self.post("auth/register/code", DETAILS, 429)
        self.assertEqual(early["code"], "code_too_soon")
        self.assertLessEqual(early["retry_after"], 61)
        for _ in range(7):
            self.later(minutes=2)
            self.post("auth/register/code", DETAILS, 202)
        self.later(minutes=2)
        self.assertEqual(self.post("auth/register/code", DETAILS, 429)["code"], "code_limit")

    def test_existing_account_is_revealed_only_after_the_code(self):
        self.register()
        self.later(minutes=2)
        self.post("auth/register/code", DETAILS, 202, Client())
        errors = self.post("auth/register", {**DETAILS, "code": self.last_code()}, 400, Client())["errors"]
        self.assertEqual(errors[0]["code"], "phone_taken")


class LoginTests(SmsTestCase):
    def setUp(self):
        super().setUp()
        self.register()
        self.other = Client()

    def test_login_and_logout(self):
        self.post("auth/login", {"phone": PHONE, "password": DETAILS["password"]}, client=self.other)
        self.assertEqual(self.other.get("/api/v1/owner/businesses/").status_code, 200)
        self.post("auth/logout", status=204, client=self.other)
        self.assertEqual(self.other.get("/api/v1/owner/businesses/").status_code, 401)

    def test_wrong_password_and_unknown_phone_look_the_same(self):
        wrong = self.post("auth/login", {"phone": PHONE, "password": "x"}, 400, self.other)
        unknown = self.post("auth/login", {"phone": "+998907654321", "password": "x"}, 400, self.other)
        self.assertEqual(wrong, unknown)

    def test_guessing_is_limited_per_phone(self):
        for _ in range(15):
            self.post("auth/login", {"phone": PHONE, "password": "x"}, 400, self.other)
        self.post("auth/login", {"phone": "901234567", "password": DETAILS["password"]}, 429, self.other)

    def test_inactive_account_loses_its_session(self):
        User.objects.update(is_active=False)
        self.assertEqual(self.client.get("/api/v1/owner/businesses/").status_code, 401)

    def test_customer_cannot_use_owner_endpoints(self):
        User.objects.update(role="CUSTOMER")
        self.assertEqual(self.client.get("/api/v1/owner/businesses/").status_code, 403)

    def test_password_reset_ends_other_sessions(self):
        self.later(minutes=2)
        self.post("auth/password/code", {"phone": PHONE}, 202, self.other)
        new = {"phone": PHONE, "password": "river-stone-77", "code": self.last_code()}
        self.post("auth/password", new, client=self.other)
        self.assertEqual(self.other.get("/api/v1/owner/businesses/").status_code, 200)
        self.assertEqual(self.client.get("/api/v1/owner/businesses/").status_code, 401)

    def test_reset_for_unknown_phone_sends_nothing_and_says_nothing(self):
        sent = len(self.sent)
        self.post("auth/password/code", {"phone": "+998907654321"}, 202, self.other)
        self.assertEqual(len(self.sent), sent)


class CsrfTests(SmsTestCase):
    def test_login_needs_a_token_even_when_signed_out(self):
        self.register()
        strict = Client(enforce_csrf_checks=True)
        credentials = {"phone": PHONE, "password": DETAILS["password"]}
        self.post("auth/login", credentials, 403, strict)
        strict.get("/api/v1/auth/session/")
        token = strict.cookies["csrftoken"].value
        response = strict.post("/api/v1/auth/login/", credentials, content_type="application/json",
                               headers={"X-CSRFToken": token})
        self.assertEqual(response.status_code, 200)


class SmsProviderTests(TestCase):
    def setUp(self):
        cache.clear()

    @override_settings(DEBUG=False, SMS_PROVIDER="apps.notifications.sms.console")
    def test_console_provider_refuses_in_production(self):
        response = self.client.post("/api/v1/auth/register/code/", DETAILS, content_type="application/json")
        self.assertEqual((response.status_code, response.json()["code"]), (503, "sms_unavailable"))
        self.assertFalse(PhoneVerification.objects.exists())

