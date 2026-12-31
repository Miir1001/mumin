from datetime import datetime, timedelta
from io import StringIO
from unittest.mock import patch
from zoneinfo import ZoneInfo

from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.billing.models import AdCampaign
from apps.businesses.changes import assign_owner
from apps.businesses.models import Business

URL = "/api/v1/businesses/"
CENTRE = {"lat": 41.3111, "lng": 69.2797}
CHEAP_HAIRCUTS = ["Usta Barbers", "Chorsu Cut Club", "Sergeli Style", "Bektemir Barbers"]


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
        cheap = self.names(q="Haircut under 100,000 UZS", city="tashkent")
        self.assertCountEqual(cheap, CHEAP_HAIRCUTS)
        self.assertIn("Atlas Hair Studio", self.names(q="Beauty salons open today"))

    def test_price_limit_applies_to_the_service_searched_for(self):
        # Temir Barbershop trims beards for 70 000 but a haircut costs 120 000.
        self.assertNotIn("Temir Barbershop", self.names(q="haircut", max_price=100_000))
        self.assertIn("Temir Barbershop", self.names(category="barber", max_price=100_000))
        # "olish" also ends the Uzbek name of the hot towel shave.
        found = self.names(q="soch olish 100 000 so'mgacha", city="tashkent")
        self.assertCountEqual(found, CHEAP_HAIRCUTS)
        self.assertEqual(self.names(q="soch bo'yash 550 minggacha", city="tashkent"), ["Sozanda Salon", "Sergeli Style"])

    def test_search_works_in_all_languages_and_forgives_typos(self):
        for query in ("manicure", "маникюр", "manikyur", "manicur"):
            self.assertIn("Nafis Nails", self.names(q=query), query)
        self.assertEqual(self.names(q="zzzz"), [])

    def rename(self, slug, name):
        business = Business.objects.get(slug=slug)
        business.name = name
        business.save()
        business.refresh_search_text()

    def test_names_are_found_in_either_alphabet(self):
        self.rename("nafis-nails", "Zarina")
        self.rename("usta-barbers", "Топор")
        for query in ("Zarina", "зарина", "Зарина", "zarin"):
            self.assertIn("Zarina", self.names(q=query), query)
        for query in ("топор", "topor", "TOPOR"):
            self.assertEqual(self.names(q=query)[0], "Топор", query)

    def test_an_exact_name_comes_first_and_is_not_read_as_filters(self):
        self.rename("nafis-nails", "Best Beauty Bukhara")
        for query in ("best beauty bukhara", "Best Beauty BUKHARA"):
            data = self.get(q=query, city="bukhara")
            self.assertEqual(data["results"][0]["name"], "Best Beauty Bukhara", query)
            # It is in Tashkent, so the search moves there.
            self.assertEqual(data["interpreted"]["city"], "tashkent")
        self.assertEqual(self.get(q="best beauty bukhara", district="chilanzar")["count"], 0)

    def test_naming_a_business_after_a_service_gives_no_advantage(self):
        self.rename("nafis-nails", "Manicure")
        with patch("apps.businesses.selectors._named_business", return_value=None):
            usual = self.names(q="manicure")
        self.assertEqual(self.names(q="manicure"), usual)

    def test_names_are_offered_while_typing(self):
        self.rename("nafis-nails", "Zarina")
        self.rename("usta-barbers", "Mia Zarina")

        def offered(q, **params):
            return [b["name"] for b in self.get(URL + "names/", q=q, **params)]

        for query in ("zari", "Зари", "зарина", "zarinna"):
            self.assertCountEqual(offered(query)[:2], ["Zarina", "Mia Zarina"], query)
        self.assertEqual(offered("z"), [])
        self.assertEqual(offered("manicure"), [])
        self.assertEqual(offered("mia z", city="bukhara"), ["Mia Zarina"])
        Business.objects.filter(slug="nafis-nails").update(publication_status="DRAFT")
        self.assertNotIn("Zarina", offered("zar"))

    def test_names_that_hold_the_words_come_before_other_matches(self):
        self.rename("bektemir-barbers", "Qwerty Nur")
        other = Business.objects.get(slug="nafis-nails")
        other.search_text += " qwerty"
        other.save()
        AdCampaign.objects.all().delete()
        self.assertEqual(self.names(q="qwerty"), ["Qwerty Nur", "Nafis Nails"])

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
        recommended = self.get(city="tashkent")["results"]
        self.assertEqual([b["is_sponsored"] for b in recommended[:4]], [True, True, True, False])
        ratings = [b["rating"] for b in self.get(sort="rating")["results"]]
        self.assertEqual(ratings, sorted(ratings, reverse=True))
        self.assertEqual({b["promoted_in"] for b in self.get(sort="rating")["results"]}, {""})
        self.assertEqual(len(self.names(placement="HOMEPAGE", city="tashkent")), 3)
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
        # Districts, count, page, and one prefetch each for services and hours.
        for size in (3, 18):
            with self.assertNumQueries(5):
                self.get(page_size=size)

    def test_categories_and_locations(self):
        categories = {c["slug"]: c for c in self.get("/api/v1/categories/")}
        self.assertEqual(categories["nails"]["business_count"], 7)
        nails = next(c for c in self.get("/api/v1/categories/", city="bukhara") if c["slug"] == "nails")
        self.assertEqual(nails["business_count"], 2)
        self.assertEqual(categories["nails"]["names"]["ru"], "Ногтевые студии")
        self.assertEqual(len(self.get("/api/v1/locations/")[0]["districts"]), 12)


    def test_cities(self):
        def cities(**params):
            return {b["city"] for b in self.get(page_size=48, **params)["results"]}

        listed = self.get("/api/v1/locations/")
        self.assertEqual([c["slug"] for c in listed][:2], ["tashkent", "bukhara"])
        self.assertEqual(len(listed), 14)
        self.assertTrue(all(len(c["districts"]) > 10 for c in listed))
        self.assertEqual(cities(), {"tashkent", "bukhara"})
        self.assertEqual(cities(city="bukhara"), {"bukhara"})
        # A place in the phrase or a chosen district beats the chosen city.
        for phrase in ("massage in Bukhara", "массаж в Бухаре", "Buxoroda massaj"):
            answer = self.get(q=phrase, city="tashkent")
            self.assertEqual(answer["interpreted"]["city"], "bukhara", phrase)
            self.assertEqual({b["city"] for b in answer["results"]}, {"bukhara"}, phrase)
        self.assertEqual(cities(q="Old Bukhara", city="tashkent"), {"bukhara"})
        self.assertEqual(cities(district="mirabad", city="bukhara"), {"tashkent"})
        for phrase, city, district in (
            ("massaj Samarqandda", "samarkand", None), ("маникюр в Хиве", "khorezm", "khiva"),
            ("nails in Tashkent region", "tashkent-region", None), ("маникюр в Ташкентской области", "tashkent-region", None),
            ("Qarshida massaj", "kashkadarya", "karshi"), ("Kattakurgan district", "samarkand", "kattakurgan-district"),
            ("uzun soch", "tashkent", None), ("akne qarshi", "tashkent", None),
        ):
            read = self.get(q=phrase, city="tashkent")["interpreted"]
            self.assertEqual((read["city"], read["district"]), (city, district), phrase)
        # Both cities offer every category.
        for category in self.get("/api/v1/categories/"):
            self.assertEqual(cities(category=category["slug"]), {"tashkent", "bukhara"})

    def test_distances_are_measured_within_the_city(self):
        def furthest(**params):
            return max(b["distance_km"] for b in self.get(page_size=48, **params)["results"])

        self.assertLess(furthest(), 20)
        # From Tashkent, Bukhara is measured from its own centre.
        self.assertLess(furthest(city="bukhara", **CENTRE), 5)
        self.assertGreater(furthest(**CENTRE), 400)
        self.assertLess(self.get(URL + "gavhar-salon/")["distance_km"], 5)
        self.assertEqual(self.get(city="bukhara", radius=0.1)["count"], 0)
        self.assertGreater(self.get(city="bukhara", radius=5)["count"], 10)

    def test_the_map_shows_what_is_inside_it(self):
        box = self.get(URL + "map/", bbox="64.3,39.7,64.5,39.8", city="tashkent", q="massage")
        self.assertEqual({b["city"] for b in box["results"]}, {"bukhara"})


class SampleDataTests(TestCase):
    @override_settings(DEBUG=False)
    def test_samples_never_load_in_production(self):
        with self.assertRaises(CommandError):
            call_command("load_sample_businesses")


class DirectoryTests(TestCase):
    def test_real_businesses_are_added_once_and_marked_until_claimed(self):
        call_command("load_reference_data", verbosity=0, stdout=StringIO())
        call_command("load_directory", stdout=StringIO())
        listed = Business.objects.filter(is_unclaimed=True)
        total = listed.count()
        self.assertGreater(total, 200)
        for business in listed.prefetch_related("services", "working_hours"):
            business.full_clean()
            self.assertIsNone(business.rating_average)
            self.assertFalse(business.cover_url or business.services.all() or business.working_hours.all())
            self.assertTrue(business.phone or business.website or business.instagram or business.telegram)

        claimed, removed = listed[:2]
        owner = User.objects.create(
            phone_number="+998901110022", full_name="Owner", role=User.Role.BUSINESS_OWNER,
        )
        assign_owner(claimed, owner)
        removed.publication_status = Business.Status.DELETED
        removed.save()
        call_command("load_directory", stdout=StringIO())
        self.assertEqual(Business.objects.count(), total)
        self.assertTrue(listed.exclude(google_place_id="").exists())
        self.assertFalse(self.client.get(f"/api/v1/businesses/{claimed.slug}/").json()["is_unclaimed"])
        self.assertEqual(self.client.get(f"/api/v1/businesses/{removed.slug}/").status_code, 404)
