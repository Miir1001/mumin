import os
import re
from io import StringIO
from unittest.mock import patch

import pyotp
from django.core.management import CommandError, call_command
from django.db import DatabaseError, transaction
from django.test import Client
from django.urls import get_resolver

from apps.accounts.models import User
from apps.administration.models import AdminAuditLog
from apps.businesses.models import Business, BusinessOwner
from apps.businesses.tests.test_onboarding import OWNER, STEPS, BusinessTestCase, photo

PHONE = "+998900000001"
PASSWORD = "correct horse battery"


def provision(**options):
    output = StringIO()
    with patch.dict(os.environ, {"SUPER_ADMIN_PASSWORD": options.pop("password", PASSWORD)}):
        call_command("create_super_admin", **{"phone": PHONE, "name": "Founder", **options}, stdout=output)
    return re.search(r"Key: (\w+)", output.getvalue()).group(1)


class AdminTestCase(BusinessTestCase):
    def setUp(self):
        super().setUp()
        self.secret = provision()
        self.founder = User.objects.get(role="SUPER_ADMIN")
        self.admin = Client()
        self.sign_in()

    def sign_in(self, status=200, client=None, **changes):
        data = {"phone": PHONE, "password": PASSWORD, "otp": pyotp.TOTP(self.secret).now(), **changes}
        return self.post("auth/login", data, status, client or self.admin)

    def call(self, method, path, data=None, status=200, client=None):
        response = getattr(client or self.admin, method)(
            f"/api/v1/{path}", data or {}, **({} if method == "get" else {"content_type": "application/json"})
        )
        self.assertEqual(response.status_code, status, response.content)
        return response.json() if response.content else None

    def state(self, pk, action, note="", status=200):
        return self.call("post", f"admin/businesses/{pk}/status/", {"action": action, "note": note}, status)

    def request_change(self, pk, field, value, status=201, client=None):
        return self.call("post", f"{OWNER}/{pk}/change-requests/", {"field": field, "value": value},
                         status, client or self.client)

    def decide(self, pk, decision, note="", status=200):
        return self.call("post", f"admin/change-requests/{pk}/", {"decision": decision, "note": note}, status)

    def last(self):
        return AdminAuditLog.objects.first()


class FounderTests(AdminTestCase):
    def test_only_one_and_only_by_command(self):
        with self.assertRaisesMessage(CommandError, "already exists"):
            provision(phone="+998900000002")
        with self.assertRaisesMessage(CommandError, "at least 12"):
            provision(reset=True, password="Qx7!pLz9")
        self.post("auth/register/code", {"full_name": "Eve", "phone": "+998905555555", "password": "tashkent-2026-x"}, 202)
        user = self.post("auth/register", {
            "full_name": "Eve", "phone": "+998905555555", "password": "tashkent-2026-x",
            "code": self.last_code(), "role": "SUPER_ADMIN",
        }, 201, Client())["user"]
        self.assertEqual(user["role"], "BUSINESS_OWNER")

    def test_simple_login_exists_only_in_development(self):
        simple = {"phone": PHONE, "name": "", "reset": True, "simple": True}
        with patch.dict(os.environ, {"SUPER_ADMIN_PASSWORD": "1234"}):
            with self.settings(DEBUG=False), self.assertRaisesMessage(CommandError, "only in development"):
                call_command("create_super_admin", **simple)
            with self.settings(DEBUG=True):
                call_command("create_super_admin", **simple, stdout=StringIO())
        with self.settings(DEBUG=True):
            self.sign_in(400, Client(), password="4321", otp="")
            self.sign_in(200, Client(), password="1234", otp="")
        # The same database behind a public site lets nobody in.
        with self.settings(DEBUG=False):
            self.sign_in(400, Client(), password="1234", otp="")
            self.sign_in(400, Client(), password="1234", otp="000000")

    def test_development_still_asks_for_an_existing_factor(self):
        with self.settings(DEBUG=True):
            self.sign_in(400, Client(), otp="")

    def test_second_factor(self):
        code = pyotp.TOTP(self.secret).now()
        self.assertEqual(self.sign_in(400, Client(), otp="")["errors"][0]["code"], "otp_required")
        # A code that was already used is as good as a wrong one.
        self.assertEqual(self.sign_in(400, Client(), otp=code)["errors"][0]["code"], "otp_wrong")
        # A wrong password never reveals that a second factor exists.
        self.assertNotIn("otp", str(self.sign_in(400, Client(), password="wrong-password")))
        self.assertLessEqual(self.admin.session.get_expiry_age(), 12 * 3600)

    def test_sms_cannot_reset_the_founder(self):
        sent = len(self.sent)
        self.post("auth/password/code", {"phone": PHONE}, 202)
        self.assertEqual(len(self.sent), sent)

    def test_reset_command_ends_sessions(self):
        self.secret = provision(reset=True, password="another long password")
        self.call("get", "admin/overview/", status=401)
        self.sign_in(password="another long password")

    def test_every_admin_endpoint_refuses_everyone_else(self):
        paths = [
            re.sub(r"<[^>]+>|\(\?P<key>[^)]*\)", "1", str(p.pattern)).replace("settings/1", "settings/platform").strip("^$")
            for include in get_resolver().url_patterns if hasattr(include, "url_patterns")
            for p in include.url_patterns if "admin/" in str(p.pattern)
        ]
        self.assertGreater(len(paths), 15)
        for path in paths:
            for method in ("get", "post", "patch", "delete"):
                self.call(method, path, status=403, client=self.client)
                self.call(method, path, status=401, client=Client())

    def test_audit_log_cannot_be_changed(self):
        self.call("patch", "admin/settings/platform/", {"min_photos": 2})
        entry = self.last()
        self.assertEqual((entry.action, entry.changes), ("platform.edited", {"min_photos": {"old": 0, "new": 2}}))
        for change in (lambda: AdminAuditLog.objects.update(note="x"), lambda: AdminAuditLog.objects.all().delete()):
            with self.assertRaises(DatabaseError), transaction.atomic():
                change()
        self.assertEqual(self.call("get", "admin/audit-logs/")["count"], 1)


class BusinessAdminTests(AdminTestCase):
    def test_create_publish_and_hand_over(self):
        pk = self.call("post", "admin/businesses/", {"name": "Lola Studio", "category": "nails",
                       "description": "Manikyur va pedikyur, markazda."}, 201)["id"]
        self.call("patch", f"{OWNER}/{pk}/", {**STEPS, "is_identity_verified": True})
        self.assertIn("media", str(self.state(pk, "publish", status=400)))
        self.upload(pk, client=self.admin)
        self.assertEqual(self.state(pk, "publish")["publication_status"], "PUBLISHED")
        public = self.call("get", "businesses/lola-studio/", client=Client())
        self.assertTrue(public["is_identity_verified"])
        self.assertFalse(Business.objects.get(pk=pk).is_phone_verified)

        self.call("get", f"{OWNER}/{pk}/", status=404, client=self.client)
        self.call("post", f"admin/businesses/{pk}/owners/", {"phone": "+998901234567"}, 204)
        self.assertTrue(self.call("get", f"{OWNER}/{pk}/", client=self.client)["is_phone_verified"])
        self.assertNotIn("owners", self.call("get", f"{OWNER}/{pk}/", client=self.client))
        # A new primary owner replaces the old one.
        self.call("post", f"admin/businesses/{pk}/owners/", {"phone": "+998907654321"}, 204)
        self.call("get", f"{OWNER}/{pk}/", status=404, client=self.client)
        self.assertFalse(Business.objects.get(pk=pk).is_phone_verified)
        rival = User.objects.get(phone_number="+998907654321")
        self.call("delete", f"admin/businesses/{pk}/owners/{rival.pk}/", status=204)
        self.call("get", f"{OWNER}/{pk}/", status=404, client=self.rival)
        self.call("post", f"admin/businesses/{pk}/owners/", {"phone": "+998909999999"}, 400)

    def test_statuses(self):
        pk = self.publish()
        self.state(pk, "suspend", status=400)
        self.state(pk, "suspend", "Complaints")
        self.assertEqual((self.last().action, self.last().note), ("business.suspend", "Complaints"))
        self.assertEqual(self.call("get", "businesses/")["count"], 0)
        self.assertEqual(self.call("get", f"{OWNER}/{pk}/", client=self.client)["status_note"], "Complaints")
        self.assertEqual(self.patch(pk, {"description": "x" * 30}, 409)["code"], "suspended")
        self.post(f"{OWNER}/{pk}/publish", status=409)
        self.assertEqual(self.state(pk, "publish", status=409)["code"], "wrong_status")
        self.assertEqual(self.state(pk, "restore")["publication_status"], "UNPUBLISHED")
        self.state(pk, "publish")
        self.state(pk, "delete")
        self.assertEqual(self.call("get", "admin/businesses/")["count"], 0)
        self.assertEqual(self.call("get", "admin/businesses/", {"status": "DELETED"})["count"], 1)
        self.assertEqual(self.state(pk, "restore")["publication_status"], "UNPUBLISHED")

    def test_withheld_listing_can_be_allowed_once_and_for_all(self):
        pk = self.publish(description="Салон красоты и онлайн-казино для гостей")
        found = self.call("get", "admin/businesses/", {"withheld": "true"})
        self.assertEqual([b["id"] for b in found["results"]], [pk])
        self.assertEqual(self.patch(pk, {"telegram": "new_name"}, 409)["code"], "being_checked")
        self.state(pk, "publish")
        self.assertEqual(self.patch(pk, {"telegram": "new_name"})["publication_status"], "PUBLISHED")

    def test_filters(self):
        pk = self.publish()
        self.publish(self.rival, color="red", name="Barber One", category="barber", phone="712000000",
                     location={**STEPS["location"], "district": "chilanzar", "lat": 41.275, "lng": 69.205})
        for params, expected in (
            ({"q": "gulnoza"}, True), ({"q": "90 123 45 67"}, True), ({"category": "hair"}, True),
            ({"district": "mirabad"}, True), ({"verified": "phone"}, True), ({"q": "barber"}, False),
            ({"verified": "none"}, False), ({"status": "DRAFT"}, None),
        ):
            ids = [b["id"] for b in self.call("get", "admin/businesses/", params)["results"]]
            self.assertEqual(ids == [pk], expected is True, params)
            self.assertEqual(ids == [], expected is None, params)
        self.call("get", "admin/businesses/", {"status": "nonsense"}, 400)
        overview = self.call("get", "admin/overview/")
        self.assertEqual((overview["businesses"]["published"], overview["users"]["owners"]), (2, 2))

    def test_suspended_owner_is_signed_out(self):
        pk = self.publish()
        owner = User.objects.get(phone_number="+998901234567")
        self.call("post", f"admin/owners/{owner.pk}/status/", {"action": "suspend", "note": "Fraud"}, 204)
        self.assertEqual(self.client.get(f"/api/v1/{OWNER}/{pk}/").status_code, 401)
        self.assertEqual(self.call("get", "admin/owners/", {"status": "suspended"})["count"], 1)
        self.call("post", f"admin/owners/{owner.pk}/status/", {"action": "restore"}, 204)
        self.call("post", f"admin/owners/{self.founder.pk}/status/", {"action": "suspend", "note": "x"}, 404)


class OwnerEditTests(AdminTestCase):
    def test_normal_edits_are_immediate(self):
        pk = self.publish()
        self.patch(pk, {"description": "Yangi tavsif, yigirma belgidan uzun.", "telegram": "fresh"})
        public = self.call("get", "businesses/gulnoza-beauty/", client=Client())
        self.assertEqual((public["telegram"], public["description"][:4]), ("fresh", "Yang"))
        # Found by a service added after publication.
        self.patch(pk, {"services": [{"name_uz": "Keratin", "price": 500000, "duration_minutes": 60}]})
        self.assertEqual(self.call("get", "businesses/", {"q": "keratin"}, client=Client())["count"], 1)

    def test_public_listing_stays_complete_and_clean(self):
        pk = self.publish()
        self.assertEqual(self.codes(self.patch(pk, {"services": []}, 400)), [("services", "service_missing")])
        self.assertEqual(Business.objects.get(pk=pk).services.count(), 1)
        cover = Business.objects.get(pk=pk).media.get()
        self.call("delete", f"{OWNER}/{pk}/photos/{cover.pk}/", status=400, client=self.client)
        self.upload(pk, image=photo("green"))
        result = self.patch(pk, {"description": "Bizda onlayn казино ham bor, keling."})
        self.assertEqual((result["publication_status"], result["is_withheld"]), ("UNPUBLISHED", True))

    def test_sensitive_edits_need_review(self):
        pk = self.publish()
        moved = {**STEPS["location"], "lat": 41.301}
        self.assertEqual(
            self.codes(self.patch(pk, {"location": moved, "phone": "712000000"}, 400)),
            [("location", "needs_review"), ("phone", "needs_review")],
        )
        self.patch(pk, {"location": STEPS["location"], "name": "Gulnoza Hair"})
        self.call("patch", f"{OWNER}/{pk}/", {"is_identity_verified": True})
        self.assertEqual(self.codes(self.patch(pk, {"name": "Else"}, 400)), [("name", "needs_review")])

    def test_change_request_flow(self):
        pk = self.publish()
        moved = {**STEPS["location"], "address": "Yangi manzil, 5", "lat": 41.301}
        change = self.request_change(pk, "LOCATION", moved)["id"]
        self.assertEqual(self.request_change(pk, "LOCATION", moved, 400)["errors"][0]["code"], "already_requested")
        self.request_change(pk, "LOCATION", moved, 404, self.rival)
        self.request_change(pk, "PHONE", {"phone": "+998901234567"}, 400)

        def address():
            return self.call("get", "businesses/gulnoza-beauty/", client=Client())["address"]

        self.assertEqual(address(), STEPS["location"]["address"])
        self.decide(change, "ask", status=400)
        self.decide(change, "ask", "Send the new lease number")
        self.call("patch", f"owner/change-requests/{change}/", {"owner_note": "Lease 17"}, 404, self.rival)
        self.call("patch", f"owner/change-requests/{change}/", {"owner_note": "Lease 17"}, client=self.client)
        self.assertEqual(address(), STEPS["location"]["address"])
        self.decide(change, "approve")
        self.assertEqual(address(), "Yangi manzil, 5")
        self.assertEqual(self.decide(change, "reject", "no", 409)["code"], "already_decided")
        self.assertEqual(self.last().changes["LOCATION"]["new"]["address"], "Yangi manzil, 5")

        phone = self.request_change(pk, "PHONE", {"phone": "71 200 00 00"})["id"]
        self.decide(phone, "reject", "Call us first")
        business = Business.objects.get(pk=pk)
        self.assertEqual((business.phone, business.is_phone_verified), ("+998901234567", True))
        phone = self.request_change(pk, "PHONE", {"phone": "71 200 00 00"})["id"]
        self.decide(phone, "approve")
        business.refresh_from_db()
        self.assertEqual((business.phone, business.is_phone_verified), ("+998712000000", False))

    def test_ownership_and_identity(self):
        pk = self.publish()
        manager = User.objects.get(phone_number="+998907654321")
        BusinessOwner.objects.create(business_id=pk, user=manager, ownership_role="MANAGER")
        self.assertEqual(
            self.request_change(pk, "OWNERSHIP", {"phone": manager.phone_number}, 400, self.rival)["errors"][0]["code"],
            "primary_only",
        )
        identity = self.request_change(pk, "IDENTITY", {"legal_name": "Gulnoza MChJ", "tax_id": "123456789"})
        self.decide(identity["id"], "approve")
        self.assertTrue(Business.objects.get(pk=pk).is_identity_verified)
        unknown = self.request_change(pk, "OWNERSHIP", {"phone": "+998909999999"})["id"]
        self.assertEqual(self.codes(self.decide(unknown, "approve", status=400)), [("phone", "no_such_owner")])
        self.call("delete", f"owner/change-requests/{unknown}/", status=204, client=self.client)
        transfer = self.request_change(pk, "OWNERSHIP", {"phone": manager.phone_number})["id"]
        self.decide(transfer, "approve")
        self.call("get", f"{OWNER}/{pk}/", status=404, client=self.client)
        self.assertEqual(BusinessOwner.objects.get(user=manager, is_active=True).ownership_role, "PRIMARY")

    def test_employees(self):
        pk = self.publish()
        business = Business.objects.get(pk=pk)
        service = business.services.get()
        path = f"{OWNER}/{pk}/employees/"
        employee = self.call("post", path, {
            "name": "Malika", "specialty": "Kolorist", "services": [service.pk],
            "working_hours": [{"weekday": 0, "opens_at": 600, "closes_at": 900}],
        }, 201, self.client)
        # Editing a service keeps the assignment.
        self.patch(pk, {"services": [{"id": service.pk, "name_uz": "Soch olish", "price": 170000, "duration_minutes": 45}]})
        self.assertEqual(self.call("get", path, client=self.client)[0]["services"], [service.pk])
        self.assertEqual(business.services.get().price, 170000)
        public = self.call("get", "businesses/gulnoza-beauty/", client=Client())
        self.assertEqual(public["employees"], [
            {"id": employee["id"], "name": "Malika", "specialty": "Kolorist", "services": [service.pk]}
        ])
        # Another business's services and employees are out of reach.
        other = self.publish(self.rival, color="red", name="Barber One", phone="907654321",
                             location={**STEPS["location"], "lat": 41.34})
        foreign = Business.objects.get(pk=other).services.get().pk
        self.call("patch", f"{path}{employee['id']}/", {"services": [foreign]}, 400, self.client)
        self.call("patch", f"{OWNER}/{other}/employees/{employee['id']}/", {"name": "Mine"}, 404, self.rival)
        self.call("get", path, status=404, client=self.rival)
        self.patch(other, {"services": [{"id": service.pk, "name_uz": "Hijack", "price": 1000, "duration_minutes": 45}]},
                   client=self.rival)
        self.assertEqual(business.services.get().name_uz, "Soch olish")
        self.call("delete", f"{path}{employee['id']}/", status=204, client=self.client)

    def test_account(self):
        self.call("patch", "auth/account/", {"full_name": "New Name", "role": "SUPER_ADMIN", "phone_number": "+998901111111"}, client=self.client)
        user = User.objects.get(phone_number="+998901234567")
        self.assertEqual((user.full_name, user.role), ("New Name", "BUSINESS_OWNER"))
        password = {"current": "wrong", "password": "brand-new-secret-9"}
        self.post("auth/account/password", password, 400)
        self.assertEqual(user.password, User.objects.get(pk=user.pk).password)


class ContentTests(AdminTestCase):
    def test_categories(self):
        nails = next(c for c in self.call("get", "admin/categories/") if c["slug"] == "nails")
        child = self.call("post", "admin/categories/", {"name_uz": "Gel lok", "name_ru": "Гель-лак", "name_en": "Gel polish", "parent": nails["id"]}, 201)
        self.assertEqual(child["slug"], "gel-polish")
        self.call("post", "admin/categories/", {"name_uz": "x", "name_ru": "x", "name_en": "x", "parent": child["id"]}, 400)
        public = next(c for c in self.call("get", "categories/", client=Client()) if c["slug"] == "nails")
        self.assertEqual([c["slug"] for c in public["children"]], ["gel-polish"])
        pk = self.publish(category="gel-polish")
        for query in ({"category": "nails"}, {"category": "gel-polish"}, {"q": "маникюр"}):
            self.assertEqual(self.call("get", "businesses/", query, client=Client())["count"], 1, query)
        public = next(c for c in self.call("get", "categories/", client=Client()) if c["slug"] == "nails")
        self.assertEqual(public["business_count"], 1)
        self.assertEqual(self.call("delete", f"admin/categories/{child['id']}/", status=409)["code"], "in_use")
        self.assertNotEqual(self.last().action, "category.deleted")
        self.call("patch", f"admin/categories/{child['id']}/", {"name_en": "Shellac"})
        self.assertIn("shellac", Business.objects.get(pk=pk).search_text)

    def test_districts(self):
        city = self.call("get", "admin/cities/")[0]
        new = self.call("post", f"admin/cities/{city['id']}/districts/", {"name_uz": "Yangi", "name_ru": "Новый", "name_en": "New", "lat": 41.3, "lng": 69.2}, 201)
        moved = self.call("patch", f"admin/districts/{new['id']}/", {"lat": 41.31})
        self.assertEqual((moved["lat"], moved["lng"]), (41.31, 69.2))
        self.call("delete", f"admin/districts/{new['id']}/", status=204)
        self.assertEqual(self.call("patch", f"admin/cities/{city['id']}/", {"name_en": "Toshkent"})["name_en"], "Toshkent")

    def test_homepage_and_settings(self):
        pk = self.publish()
        banner = {"title": {"uz": "Bahor"}, "link": "/explore"}
        self.call("patch", "admin/settings/homepage/", {"hero_title": {"en": "Hello"}, "banners": [banner, {**banner, "is_visible": False}], "featured": [pk]})
        site = self.call("get", "site/", client=Client())["homepage"]
        self.assertEqual((site["hero_title"]["en"], len(site["banners"]), site["featured"]), ("Hello", 1, ["gulnoza-beauty"]))
        for link in ("javascript:alert(1)", "//evil.example", "/\\evil.example", "http://plain.example"):
            self.call("patch", "admin/settings/homepage/", {"banners": [{**banner, "link": link}]}, 400)
        self.state(pk, "unpublish", "Check")
        self.assertEqual(self.call("get", "site/", client=Client())["homepage"]["featured"], [])
        self.call("patch", "admin/settings/homepage/", {"featured": [pk]}, 400)
        self.call("patch", "admin/settings/homepage/", {"sections": []}, 400)

    def test_listing_requirements(self):
        self.call("patch", "admin/settings/platform/", {"min_photos": 1})
        draft = self.complete()
        self.assertEqual(self.codes(self.post(f"{OWNER}/{draft}/publish", status=400)), [("media", "photos_missing")])
        self.upload(draft, "INTERIOR", photo("blue"))
        self.post(f"{OWNER}/{draft}/publish")
