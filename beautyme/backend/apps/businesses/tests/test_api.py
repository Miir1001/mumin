from datetime import datetime, timedelta
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.billing.models import AdCampaign
from apps.businesses.models import Business

URL = "/api/v1/businesses/"
CENTRE = {"lat": 41.3111, "lng": 69.2797}


def tashkent(*parts):
    return datetime(*parts, tzinfo=ZoneInfo("Asia/Tashkent"))


@override_settings(DEBUG=True)
class DiscoveryApiTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        call_command("load_reference_data", verbosity=0, stdout=open("/dev/null", "w"))
        with override_settings(DEBUG=True):
            call_command("load_sample_businesses", verbosity=0, stdout=open("/dev/null", "w"))

    def get(self, url=URL, status=200, **params):
        response = self.client.get(url, params)
        self.assertEqual(response.status_code, status, response.content)
        return response.json()

    def names(self, **params):
        return [b["name"] for b in self.get(page_size=48, **params)["results"]]

    def test_only_published_businesses_are_public(self):
        for status in ("DRAFT", "UNPUBLISHED", "SUSPENDED", "DELETED"):
            Business.objects.filter(slug="nafis-nails").update(publication_status=status)
            self.assertNotIn("Nafis Nails", self.names())
            self.get(URL + "nafis-nails/", status=404)
            box = self.get(URL + "map/", bbox="69,41,70,42")
            self.assertNotIn("nafis-nails", [b["slug"] for b in box["results"]])

    def test_phrases_from_the_product_spec(self):
        self.assertEqual(self.names(q="Best manicure in Mirabad"), ["Nafis Nails"])
        self.assertEqual(self.names(q="Barbershop near me")[0], "Usta Barbers")
        cheap = self.names(q="Haircut under 100,000 UZS")
        self.assertCountEqual(cheap, ["Usta Barbers", "Chorsu Cut Club"])
        self.assertIn("Atlas Hair Studio", self.names(q="Beauty salons open today"))

    def test_price_limit_applies_to_the_service_searched_for(self):
        # Temir Barbershop trims beards for 70 000 but a haircut costs 120 000.
        self.assertNotIn("Temir Barbershop", self.names(q="haircut", max_price=100_000))
        self.assertIn("Temir Barbershop", self.names(category="barber", max_price=100_000))
        # "olish" also ends the Uzbek name of the hot towel shave.
        found = self.names(q="soch olish 100 000 so'mgacha")
        self.assertCountEqual(found, ["Usta Barbers", "Chorsu Cut Club"])
        self.assertEqual(self.names(q="soch bo'yash 550 minggacha"), ["Sozanda Salon"])

    def test_search_works_in_all_languages_and_forgives_typos(self):
        for query in ("manicure", "маникюр", "manikyur", "manicur"):
            self.assertIn("Nafis Nails", self.names(q=query), query)
        self.assertEqual(self.names(q="zzzz"), [])

    def test_explicit_filters_beat_the_phrase(self):
        data = self.get(q="best manicure in Mirabad", district="chilanzar", sort="price")
        self.assertEqual([b["name"] for b in data["results"]], ["Gilos Nail Bar"])
        self.assertEqual(data["interpreted"]["sort"], "price")

    def test_nearby_uses_real_distance(self):
        results = self.get(URL + "nearby/", **CENTRE, radius=2)["results"]
        distances = [b["distance_km"] for b in results]
        self.assertEqual(distances, sorted(distances))
        self.assertTrue(distances and all(d <= 2 for d in distances))
        self.get(URL + "nearby/", status=400)

    def test_map_box(self):
        inside = self.get(URL + "map/", bbox="69.27,41.28,69.30,41.32")["results"]
        self.assertTrue(inside)
        for b in inside:
            self.assertTrue(69.27 <= b["lng"] <= 69.30 and 41.28 <= b["lat"] <= 41.32, b["name"])
        for bad in ("", "1,2,3", "a,b,c,d", "70,41,69,42", "nan,41,70,42"):
            self.get(URL + "map/", status=400, bbox=bad)

    def test_open_now_uses_tashkent_hours(self):
        # Sunday 10:30: Navo is closed on Sundays, North Line opens at 11.
        with patch.object(timezone, "now", return_value=tashkent(2026, 12, 27, 10, 30)):
            open_now = self.names(open="now")
            open_today = self.names(open="today")
        self.assertIn("Usta Barbers", open_now)
        self.assertNotIn("Navo Beauty Room", open_today)
        self.assertNotIn("North Line Barbers", open_now)
        self.assertIn("North Line Barbers", open_today)

    def test_open_now_after_midnight(self):
        late = Business.objects.get(slug="usta-barbers")
        late.working_hours.update(opens_at=600, closes_at=1500)
        with patch.object(timezone, "now", return_value=tashkent(2026, 12, 29, 0, 30)):
            self.assertEqual(self.names(open="now"), ["Usta Barbers"])

    def test_sponsorship_only_affects_recommended_order_and_expires(self):
        recommended = self.get()["results"]
        self.assertEqual([b["is_sponsored"] for b in recommended[:4]], [True, True, True, False])
        ratings = [b["rating"] for b in self.get(sort="rating")["results"]]
        self.assertEqual(ratings, sorted(ratings, reverse=True))
        self.assertEqual({b["promoted_in"] for b in self.get(sort="rating")["results"]}, {""})
        self.assertEqual(len(self.names(placement="HOMEPAGE")), 3)
        now = timezone.now()
        AdCampaign.objects.update(starts_at=now - timedelta(days=9), ends_at=now - timedelta(minutes=1))
        self.assertFalse(any(b["is_sponsored"] for b in self.get()["results"]))
        self.assertEqual(self.names(placement="HOMEPAGE"), [])

    def test_pages_do_not_overlap(self):
        for sort in ("recommended", "nearest", "rating", "reviews", "price", "newest"):
            first, second = (self.get(page=n, page_size=9, sort=sort) for n in (1, 2))
            slugs = [b["slug"] for b in first["results"] + second["results"]]
            self.assertEqual((len(slugs), len(set(slugs))), (18, 18), sort)

    def test_invalid_input_is_rejected(self):
        for params in ({"lat": 41}, {"sort": "x"}, {"min_rating": 9}, {"radius": 9999},
                       {"max_price": "abc"}, {"max_price": -1}, {"q": "x" * 121}, {"open": "maybe"}):
            self.get(status=400, **params)
        self.get(q="' OR 1=1 --%_")

    def test_api_is_read_only(self):
        for method in ("post", "put", "patch", "delete"):
            self.assertEqual(getattr(self.client, method)(URL).status_code, 405)

    def test_query_count_does_not_grow_with_results(self):
        # Districts, city, count, page, and one prefetch each for services and hours.
        for size in (3, 18):
            with self.assertNumQueries(6):
                self.get(page_size=size)

    def test_categories_and_locations(self):
        categories = {c["slug"]: c for c in self.get("/api/v1/categories/")}
        self.assertEqual(categories["nails"]["business_count"], 4)
        self.assertEqual(categories["nails"]["names"]["ru"], "Ногтевые студии")
        self.assertEqual(len(self.get("/api/v1/locations/")[0]["districts"]), 12)


class SampleDataTests(TestCase):
    @override_settings(DEBUG=False)
    def test_samples_never_load_in_production(self):
        with self.assertRaises(CommandError):
            call_command("load_sample_businesses")
