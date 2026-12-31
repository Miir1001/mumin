import shutil
import tempfile
from datetime import datetime
from io import BytesIO
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import Client, override_settings
from PIL import Image

from apps.accounts.models import User
from apps.accounts.tests.test_accounts import SmsTestCase
from apps.businesses.models import Business, BusinessMedia, ModerationFlag

MEDIA = tempfile.mkdtemp()
OWNER = "owner/businesses"

DRAFT = {"name": "Гулноза Beauty", "category": "hair", "description": "Стрижки и окрашивание рядом с метро."}
STEPS = {
    "location": {"district": "mirabad", "address": "Nukus koʻchasi, 12", "lat": 41.2951, "lng": 69.2712},
    "phone": "90 123 45 67", "telegram": "https://t.me/gulnoza_beauty", "instagram": "@gulnoza.beauty",
    "website": "gulnoza.uz",
    "services": [{"name_uz": "Soch olish", "name_ru": "Стрижка", "price": 150000, "duration_minutes": 45}],
    "working_hours": [
        {"weekday": day, "opens_at": 540, "closes_at": 1200, "break_start": 780, "break_end": 840}
        for day in range(6)
    ],
}


def photo(color="teal", size=(1200, 800), fmt="JPEG", **options):
    output = BytesIO()
    Image.new("RGB", size, color).save(output, fmt, **options)
    return SimpleUploadedFile("../../evil.php", output.getvalue(), content_type="image/jpeg")


# A fast hasher: these tests create two accounts each.
@override_settings(
    MEDIA_ROOT=MEDIA, PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"]
)
class BusinessTestCase(SmsTestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("load_reference_data", verbosity=0, stdout=open("/dev/null", "w"))

    @classmethod
    def tearDownClass(cls):
        super().tearDownClass()
        shutil.rmtree(MEDIA, ignore_errors=True)

    def setUp(self):
        super().setUp()
        self.register()
        self.rival = Client()
        self.register(self.rival, phone="+998907654321")

    def patch(self, pk, data, status=200, client=None):
        response = (client or self.client).patch(
            f"/api/v1/{OWNER}/{pk}/", data, content_type="application/json"
        )
        self.assertEqual(response.status_code, status, response.content)
        return response.json()

    def upload(self, pk, kind="COVER", image=None, status=201, client=None):
        response = (client or self.client).post(
            f"/api/v1/{OWNER}/{pk}/photos/", {"kind": kind, "image": image or photo()}
        )
        self.assertEqual(response.status_code, status, response.content)
        return response.json()

    def complete(self, client=None, color="teal", **changes):
        pk = self.post(OWNER, {**DRAFT, **changes}, 201, client)["id"]
        self.patch(pk, {**STEPS, **{k: v for k, v in changes.items() if k in STEPS}}, client=client)
        self.upload(pk, image=photo(color), client=client)
        return pk

    def codes(self, response):
        return [(e["field"], e["code"]) for e in response["errors"]]

    def publish(self, client=None, color="teal", **changes):
        pk = self.complete(client, color, **changes)
        self.post(f"{OWNER}/{pk}/publish", client=client)
        return pk


class OnboardingTests(BusinessTestCase):
    def test_draft_to_public_listing(self):
        pk = self.complete()
        self.assertEqual(self.client.get("/api/v1/businesses/").json()["count"], 0)
        result = self.post(f"{OWNER}/{pk}/publish")
        self.assertEqual((result["publication_status"], result["is_withheld"]), ("PUBLISHED", False))
        self.assertTrue(result["is_phone_verified"])
        self.assertFalse(result["is_identity_verified"])
        self.assertEqual(result["slug"], "gulnoza-beauty")
        public = Client().get("/api/v1/businesses/gulnoza-beauty/").json()
        self.assertEqual((public["telegram"], public["instagram"], public["website"], public["phone"]),
                         ("gulnoza_beauty", "gulnoza.beauty", "https://gulnoza.uz", "+998901234567"))
        self.assertEqual(public["hours"][0], [540, 1200, 780, 840])
        self.assertIsNone(public["hours"][6])
        self.assertTrue(public["cover_url"].startswith("/media/businesses/"))
        self.assertIsNone(public["rating"])
        for word in ("стрижка", "gulnoza beauty", "Mirobod"):
            found = Client().get("/api/v1/businesses/", {"q": word}).json()["count"]
            self.assertEqual(found, 1, word)

    def test_incomplete_draft_is_refused_with_reasons(self):
        pk = self.post(OWNER, {"name": "Gul", "category": "hair"}, 201)["id"]
        errors = self.codes(self.post(f"{OWNER}/{pk}/publish", status=400))
        self.assertEqual(errors, [
            ("identity", "description_short"), ("location", "location_missing"), ("contact", "phone_missing"),
            ("services", "service_missing"), ("media", "cover_missing"), ("hours", "hours_missing"),
        ])
        self.assertEqual(Business.objects.get().publication_status, "DRAFT")

    def test_owner_cannot_reach_another_owners_business(self):
        pk = self.complete()
        media = BusinessMedia.objects.get().pk
        rival = self.rival
        self.assertEqual(rival.get(f"/api/v1/{OWNER}/").json(), [])
        self.assertEqual(rival.get(f"/api/v1/{OWNER}/{pk}/").status_code, 404)
        self.patch(pk, {"name": "Mine"}, 404, rival)
        self.upload(pk, status=404, client=rival)
        self.post(f"{OWNER}/{pk}/publish", status=404, client=rival)
        self.assertEqual(rival.delete(f"/api/v1/{OWNER}/{pk}/").status_code, 404)
        self.assertEqual(rival.delete(f"/api/v1/{OWNER}/{pk}/photos/{media}/").status_code, 404)
        self.assertEqual(Client().get(f"/api/v1/{OWNER}/{pk}/").status_code, 401)

    def test_protected_fields_are_ignored(self):
        pk = self.post(OWNER, {**DRAFT, "publication_status": "PUBLISHED", "is_sample": True}, 201)["id"]
        self.patch(pk, {"publication_status": "PUBLISHED", "is_identity_verified": True, "slug": "x",
                        "is_phone_verified": True, "plan": "PLUS", "rating_average": 5,
                        "is_ownership_verified": True, "cover_url": "http://evil"})
        business = Business.objects.get()
        self.assertEqual(
            (business.publication_status, business.is_identity_verified, business.is_ownership_verified,
             business.is_phone_verified, business.rating_average,
             business.is_sample, business.cover_url),
            ("DRAFT", False, False, False, None, False, ""),
        )

    def test_other_phone_is_not_marked_verified(self):
        pk = self.complete(phone="71 200 00 00")
        self.assertFalse(self.post(f"{OWNER}/{pk}/publish")["is_phone_verified"])

    def withheld(self, pk, reason, client=None):
        result = self.post(f"{OWNER}/{pk}/publish", client=client)
        self.assertEqual((result["publication_status"], result["is_withheld"]), ("UNPUBLISHED", True))
        self.assertEqual(ModerationFlag.objects.get(business=pk).reason, reason)
        self.assertNotIn("Same photo", str(result))
        self.post(f"{OWNER}/{pk}/publish", status=409, client=client)
        self.assertEqual(Client().get(f"/api/v1/businesses/{result['slug']}/").status_code, 404)

    def test_duplicate_is_withheld(self):
        self.post(f"{OWNER}/{self.complete()}/publish")
        copy = self.complete(self.rival, "red", name="Гулноза Бьюти / Beauty",
                             location={**STEPS["location"], "lat": 41.2955}, phone="907654321")
        self.withheld(copy, "DUPLICATE", self.rival)

    def test_same_owner_may_open_a_branch(self):
        self.post(f"{OWNER}/{self.complete()}/publish")
        branch = self.complete(location={**STEPS["location"], "lat": 41.34})
        result = self.post(f"{OWNER}/{branch}/publish")
        self.assertEqual((result["publication_status"], result["slug"]), ("PUBLISHED", "gulnoza-beauty-2"))

    def test_copied_photo_is_withheld(self):
        self.post(f"{OWNER}/{self.complete()}/publish")
        copy = self.complete(self.rival, name="Other place", phone="907654321",
                             location={**STEPS["location"], "lat": 41.34})
        self.withheld(copy, "COPIED_PHOTO", self.rival)

    def test_prohibited_words_are_withheld(self):
        self.withheld(self.complete(description="Салон красоты и онлайн-казино для гостей"), "PROHIBITED_CONTENT")

    def test_a_region_reaches_its_remote_towns(self):
        pk = self.post(OWNER, DRAFT, 201)["id"]
        for district, lat, lng, status in (
            ("romitan", 40.134, 63.454, 200),  # Gazli, 80 km from Romitan
            ("khiva", 41.378, 60.363, 200),
            ("khiva", 39.655, 66.976, 400),
        ):
            place = {**STEPS["location"], "district": district, "lat": lat, "lng": lng}
            self.patch(pk, {"location": place}, status)

    def test_invalid_values(self):
        pk = self.post(OWNER, DRAFT, 201)["id"]
        hours = STEPS["working_hours"][0]
        for data, expected in (
            ({"location": {**STEPS["location"], "lat": 55.75, "lng": 37.61}}, ("location.lat", "outside_city")),
            ({"location": {**STEPS["location"], "district": "nowhere"}}, ("location.district", "does_not_exist")),
            # The pin is in Tashkent.
            ({"location": {**STEPS["location"], "district": "old-bukhara"}}, ("location.lat", "outside_city")),
            ({"website": "javascript:alert(1)"}, ("website", "invalid")),
            ({"website": "ftp://files.uz"}, ("website", "invalid")),
            ({"telegram": "a b"}, ("telegram", "invalid_username")),
            ({"phone": "123"}, ("phone", "invalid_phone")),
            ({"services": [{"name_uz": "X", "price": -5, "duration_minutes": 30}]}, ("services.0.price", "min_value")),
            ({"working_hours": [{**hours, "closes_at": 500}]}, ("working_hours.0.closes_at", "hours_order")),
            ({"working_hours": [{**hours, "break_end": 1300}]}, ("working_hours.0.break_start", "break_order")),
            ({"working_hours": [{**hours, "break_end": None}]}, ("working_hours.0.break_start", "break_order")),
            ({"working_hours": [hours, hours]}, ("working_hours", "duplicate_day")),
            ({"category": "none"}, ("category", "does_not_exist")),
        ):
            with self.subTest(data=data):
                self.assertIn(expected, self.codes(self.patch(pk, data, 400)))

    def test_images_are_cleaned_and_checked(self):
        pk = self.post(OWNER, DRAFT, 201)["id"]
        exif = Image.Exif()
        exif[0x010E] = "secret"
        exif[0x0112] = 6  # Rotated a quarter turn.
        cover = self.upload(pk, image=photo(size=(3000, 1500), exif=exif))
        self.assertEqual((cover["width"], cover["height"]), (1000, 2000))
        self.assertRegex(cover["url"], rf"^/media/businesses/{pk}/[0-9a-f]{{32}}\.webp$")
        stored = BusinessMedia.objects.get()
        with Image.open(stored.image.path) as image:
            self.assertEqual((image.format, dict(image.getexif())), ("WEBP", {}))
        for file, code in (
            (SimpleUploadedFile("a.jpg", b"<?php echo 1;"), "image_invalid"),
            (SimpleUploadedFile("a.svg", b"<svg xmlns='http://www.w3.org/2000/svg'/>"), "image_invalid"),
            (photo(size=(900, 700), fmt="GIF"), "image_invalid"),
            (photo(size=(300, 300)), "image_too_small"),
            (SimpleUploadedFile("a.jpg", photo().read()[:3000]), "image_invalid"),
        ):
            self.assertEqual(self.upload(pk, image=file, status=400)["errors"][0]["code"], code)

    def test_new_cover_replaces_the_old_file(self):
        pk = self.post(OWNER, DRAFT, 201)["id"]
        self.upload(pk)
        old = BusinessMedia.objects.get().image
        with self.captureOnCommitCallbacks(execute=True):
            new = self.upload(pk, image=photo("red"))
        self.assertFalse(old.storage.exists(old.name))
        self.assertEqual(Business.objects.get().cover_url, new["url"])
        with self.captureOnCommitCallbacks(execute=True):
            self.client.delete(f"/api/v1/{OWNER}/{pk}/photos/{new['id']}/")
        self.assertEqual(Business.objects.get().cover_url, "")

    def test_photo_and_draft_limits(self):
        pk = self.post(OWNER, DRAFT, 201)["id"]
        for _ in range(10):
            self.upload(pk, "INTERIOR")
        self.assertEqual(self.upload(pk, "INTERIOR", status=400)["errors"][0]["code"], "too_many_photos")
        for _ in range(4):
            self.post(OWNER, DRAFT, 201)
        self.assertEqual(self.post(OWNER, DRAFT, 400)["errors"][0]["code"], "too_many_drafts")
        self.client.delete(f"/api/v1/{OWNER}/{pk}/")
        self.assertEqual(Business.objects.get(pk=pk).publication_status, "DELETED")
        self.post(OWNER, DRAFT, 201)

    def test_reserved_page_names_are_not_used_as_addresses(self):
        self.assertEqual(self.post(f"{OWNER}/{self.complete(name='Dashboard')}/publish")["slug"], "dashboard-2")

    def test_open_now_respects_the_break(self):
        self.post(f"{OWNER}/{self.complete()}/publish")
        for hour, count in ((10, 1), (13, 0), (15, 1), (21, 0)):
            now = datetime(2026, 12, 28, hour, 30, tzinfo=ZoneInfo("Asia/Tashkent"))
            with patch("django.utils.timezone.now", return_value=now):
                found = Client().get("/api/v1/businesses/", {"open": "now"}).json()["count"]
            self.assertEqual(found, count, hour)

    def test_role_change_is_not_possible(self):
        self.patch(self.post(OWNER, {**DRAFT, "role": "SUPER_ADMIN"}, 201)["id"], {"role": "SUPER_ADMIN"})
        self.assertEqual(set(User.objects.values_list("role", flat=True)), {"BUSINESS_OWNER"})
