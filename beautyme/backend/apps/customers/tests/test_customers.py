from django.test import Client

from apps.accounts.models import User
from apps.administration.tests.test_administration import AdminTestCase
from apps.analytics.models import DailyStat
from apps.appointments.tests.test_booking import Booking

FAVORITES = "customer/favorites/"


class CustomerTests(Booking, AdminTestCase):
    def setUp(self):
        super().setUp()
        self.open_booking()

    def test_role_is_fixed(self):
        self.assertEqual(self.customer.role, "CUSTOMER")  # The request asked for SUPER_ADMIN.
        self.ask("get", "owner/businesses/", status=403, client=self.guest)
        self.ask("get", "admin/overview/", status=403, client=self.guest)
        self.ask("post", "auth/become-owner/", status=401, client=Client())
        user = self.ask("post", "auth/become-owner/", {"role": "SUPER_ADMIN"}, client=self.guest)["user"]
        self.assertEqual(user["role"], "BUSINESS_OWNER")
        self.ask("get", "owner/businesses/", client=self.guest)
        self.ask("post", "auth/become-owner/", client=self.admin)
        self.assertEqual(User.objects.get(pk=self.founder.pk).role, "SUPER_ADMIN")

    def test_admin_sees_and_suspends(self):
        found = self.ask("get", "admin/owners/", {"role": "customer"}, client=self.admin)["results"]
        self.assertEqual([row["phone_number"] for row in found], ["+998935550001"])
        self.assertEqual(self.ask("get", "admin/owners/", client=self.admin)["count"], 2)
        self.ask("post", f"admin/owners/{self.customer.pk}/status/", {"action": "suspend", "note": "Spam"}, 204,
                 self.admin)
        self.assertEqual(self.last().action, "customer.suspend")
        self.ask("get", FAVORITES, status=401, client=self.guest)
        self.ask("post", f"admin/owners/{self.founder.pk}/status/", {"action": "suspend", "note": "x"}, 404, self.admin)

    def test_favorites(self):
        malika = self.employee()
        slug = {"business": self.business.slug}
        for _ in range(2):
            self.ask("post", FAVORITES, slug, 204, self.guest)
        self.ask("post", FAVORITES, {"employee": malika}, 204, self.guest)
        self.assertEqual(sum(DailyStat.objects.filter(kind="FAVORITE").values_list("count", flat=True)), 2)
        self.ask("post", FAVORITES, {**slug, "employee": malika}, 400, self.guest)
        self.ask("post", FAVORITES, {"business": "nobody"}, 404, self.guest)
        self.ask("post", FAVORITES, slug, 401, Client())
        found = self.ask("get", FAVORITES, client=self.guest)
        self.assertEqual(found["businesses"][0]["slug"], self.business.slug)
        self.assertEqual(found["employees"][0]["business_name"], self.business.name)
        self.assertEqual(self.ask("get", FAVORITES, client=self.rival), {"businesses": [], "employees": []})
        ids = self.ask("get", FAVORITES, {"ids": 1}, client=self.guest)
        self.assertEqual(ids, {"businesses": [self.business.slug], "employees": [malika]})
        # A hidden business disappears and comes back.
        self.state_of(self.pk, "unpublish")
        self.assertEqual(self.ask("get", FAVORITES, client=self.guest), {"businesses": [], "employees": []})
        self.state_of(self.pk, "publish")
        self.ask("delete", FAVORITES, slug, 204, self.guest)
        self.assertEqual(self.ask("get", FAVORITES, {"ids": 1}, client=self.guest)["businesses"], [])

    def state_of(self, pk, action):
        self.ask("post", f"admin/businesses/{pk}/status/", {"action": action, "note": "Tekshiruv"}, client=self.admin)

    def test_visitors_cannot_count_bookings(self):
        self.ask("post", "events/", {"events": [{"business": self.business.slug, "kind": "BOOKING"}]}, 400, Client())
        self.assertFalse(DailyStat.objects.filter(kind="BOOKING").exists())
