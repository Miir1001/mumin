from io import StringIO

from django.core.management import call_command
from django.test import Client, TestCase, override_settings

from apps.administration.models import AdminAuditLog, PlatformSetting
from apps.administration.tests.test_administration import AdminTestCase
from apps.appointments.tests.test_booking import Booking
from apps.businesses.models import Business
from apps.notifications.models import Notification
from apps.reviews.models import BusinessReview, Report

REVIEWS = "customer/reviews"


class ReviewTests(Booking, AdminTestCase):
    def setUp(self):
        super().setUp()
        self.open_booking()

    def write(self, visit, rating=5, text="Zoʻr usta", status=201, client=None):
        return self.ask("post", f"{REVIEWS}/", {"appointment": visit.pk, "rating": rating, "text": text},
                        status, client or self.guest)

    def rating(self):
        business = Business.objects.get(pk=self.pk)
        return business.rating_average and float(business.rating_average), business.review_count

    def public(self):
        return self.ask("get", f"businesses/{self.business.slug}/reviews/", client=Client())

    def test_only_after_a_completed_visit(self):
        for state in ("PENDING", "CONFIRMED", "CANCELLED", "DECLINED", "NO_SHOW"):
            visit = self.visited(status=state)
            self.assertEqual(self.write(visit, status=409)["code"], "not_reviewable", state)
            visit.delete()
        self.write(self.visited(days=90), status=409)  # Too long ago.
        visit = self.visited()
        self.write(visit, status=404, client=self.rival)  # Somebody else's visit.
        self.write(visit, status=401, client=Client())
        self.write(visit, status=403, client=self.admin)
        self.write(visit, rating=6, status=400)
        self.write(visit, rating=0, status=400)
        review = self.write(visit, rating=4)
        self.assertEqual(review["status"], "PUBLISHED")
        self.assertEqual(self.rating(), (4.0, 1))
        self.assertEqual(self.write(self.visited(days=2), status=409)["code"], "already_reviewed")
        found = self.public()
        self.assertEqual(found["ratings"], [0, 1, 0, 0, 0])
        self.assertEqual(found["results"][0]["author"], "Dilnoza Y.")
        self.assertNotIn("customer_phone", found["results"][0])

    def test_owner_cannot_review_the_own_business(self):
        visit = self.visited(self.client)
        self.assertEqual(self.write(visit, status=409, client=self.client)["code"], "own_business")
        self.assertEqual(self.rating(), (None, 0))

    def test_edit_and_remove(self):
        pk = self.write(self.visited(), rating=2)["id"]
        self.ask("patch", f"{REVIEWS}/{pk}/", {"rating": 5, "text": "Yaxshi"}, client=self.guest)
        self.assertEqual(self.rating(), (5.0, 1))
        self.ask("patch", f"{REVIEWS}/{pk}/", {"rating": 1}, 404, self.rival)
        self.ask("delete", f"{REVIEWS}/{pk}/", status=204, client=self.guest)
        self.assertEqual(self.rating(), (None, 0))
        self.ask("patch", f"{REVIEWS}/{pk}/", {"rating": 1}, 404, self.guest)
        self.write(self.visited(), rating=3)  # Once more, for a visit.
        self.assertEqual(self.rating(), (3.0, 1))

    def test_held_until_checked(self):
        review = self.write(self.visited(), text="Bu casino va stavka")
        self.assertEqual((review["status"], self.rating()), ("PENDING", (None, 0)))
        self.assertEqual(self.public()["count"], 0)
        self.assertEqual(Notification.objects.get(kind="ADMIN_REVIEW").user, self.founder)
        path = f"admin/reviews/{review['id']}/"
        self.ask("post", path, {"action": "publish"}, 403)
        self.ask("post", path, {"action": "publish"}, 204, self.admin)
        self.assertEqual(self.rating(), (5.0, 1))
        self.assertEqual(self.codes(self.ask("post", path, {"action": "hide"}, 400, self.admin)), [("note", "required")])
        self.ask("post", path, {"action": "hide", "note": "Haqorat"}, 204, self.admin)
        self.assertEqual(self.rating(), (None, 0))
        self.assertEqual(AdminAuditLog.objects.first().action, "review.hide")
        # The author cannot undo that.
        for method in ("patch", "delete"):
            answer = self.ask(method, f"{REVIEWS}/{review['id']}/", {"rating": 5}, 409, self.guest)
            self.assertEqual(answer["code"], "review_hidden")
        self.assertEqual(self.write(self.visited(days=3), status=409)["code"], "review_hidden")

    def test_check_first_setting(self):
        PlatformSetting.objects.update_or_create(key="platform", defaults={"value": {"reviews_checked_first": True}})
        self.assertEqual(self.write(self.visited())["status"], "PENDING")

    def test_reply(self):
        pk = self.write(self.visited())["id"]
        self.ask("post", f"owner/reviews/{pk}/", {"reply": "x"}, 404, self.rival)
        self.ask("post", f"owner/reviews/{pk}/", {"reply": "Rahmat!"}, 204)
        self.assertEqual(self.public()["results"][0]["reply"], "Rahmat!")
        self.assertTrue(Notification.objects.filter(user=self.customer, kind="REVIEW_ANSWERED").exists())
        self.assertEqual(self.ask("get", "owner/reviews/", {"unanswered": 1})["count"], 0)
        self.assertEqual(self.ask("get", "owner/reviews/", client=self.rival)["count"], 0)
        self.assertEqual(BusinessReview.objects.get().rating, 5)

    def test_reports(self):
        pk = self.write(self.visited(), rating=1)["id"]
        self.ask("post", "reports/", {"review": pk, "reason": "FAKE"}, 204)  # The owner disputes it.
        self.assertEqual(self.ask("post", "reports/", {"review": pk, "reason": "FAKE"}, 409)["code"], "already_reported")
        self.assertEqual(self.rating(), (1.0, 1))  # A report alone changes nothing.
        self.ask("post", "reports/", {"business": self.business.slug, "reason": "WRONG_INFO"}, 204, self.guest)
        self.ask("post", "reports/", {"business": self.business.slug, "reason": "FAKE"}, 401, Client())
        self.ask("post", "reports/", {"business": self.business.slug, "review": pk, "reason": "FAKE"}, 400)
        self.ask("get", "admin/reports/", status=403)
        found = self.ask("get", "admin/reports/", {"status": "OPEN"}, client=self.admin)["results"]
        self.assertEqual([bool(r["review"]) for r in found], [False, True])
        path = f"admin/reports/{found[1]['id']}/"
        self.ask("post", path, {"action": "dismiss", "note": "Tashrif bor"}, 204, self.admin)
        self.ask("post", path, {"action": "resolve", "note": "Yana"}, 409, self.admin)
        self.assertEqual(Report.objects.filter(status="OPEN").count(), 1)


class SampleReviewTests(TestCase):
    @override_settings(DEBUG=True)
    def test_examples_match_the_business_and_are_never_stored(self):
        call_command("load_reference_data", stdout=StringIO())
        call_command("load_sample_businesses", stdout=StringIO())
        for business in Business.objects.filter(is_sample=True):
            data = self.client.get(f"/api/v1/businesses/{business.slug}/reviews/").json()
            found = data["results"]
            self.assertEqual(data["count"], business.review_count)
            self.assertEqual(sum(data["ratings"]), len(found))
            mean = sum(r["rating"] for r in found) / len(found)
            self.assertAlmostEqual(float(business.rating_average), mean, delta=0.051)
            self.assertEqual(len({r["text"] for r in found}), len(found))
            offered = set(business.services.values_list("name_en", flat=True))
            self.assertLessEqual({r["service_names"]["en"] for r in found}, offered)
        self.assertEqual(Business.objects.values("cover_url").distinct().count(), Business.objects.count())
        self.assertFalse(BusinessReview.objects.exists())
