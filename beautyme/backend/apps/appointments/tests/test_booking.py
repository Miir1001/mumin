from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, time, timedelta

from django.core.management import call_command
from django.db import IntegrityError, connection, transaction
from django.test import Client, TransactionTestCase
from django.utils import timezone

from apps.accounts.models import User
from apps.administration.models import PlatformSetting
from apps.administration.tests.test_administration import AdminTestCase
from apps.analytics.models import DailyStat
from apps.appointments.models import Appointment
from apps.appointments.service import BookingConflict, book
from apps.billing.tests.test_billing import Shop
from apps.businesses.models import Business, BusinessEmployee, BusinessLocation, BusinessWorkingHour
from apps.businesses.tests.test_onboarding import OWNER, BusinessTestCase
from apps.categories.models import BusinessCategory
from apps.locations.models import District
from apps.notifications.models import Notification
from apps.services.models import BusinessService
from apps.tasks import run_all

VISITS = "customer/appointments"


def at(day, hour, minute=0):
    return timezone.make_aware(datetime.combine(day, time(hour, minute)))


class Booking(Shop):
    """An open shop (Monday to Saturday, 9:00 to 20:00, lunch 13:00 to 14:00, a 45 minute service
    without named specialists) and one customer."""

    def open_booking(self):
        self.open_shop()
        self.service = self.business.services.get()
        self.owner = User.objects.get(phone_number="+998901234567")
        self.guest = Client()
        self.join(self.guest, "+998935550001")
        self.customer = User.objects.get(phone_number="+998935550001")
        day = timezone.localdate() + timedelta(days=2)
        self.day = day + timedelta(days=1) if day.weekday() == 6 else day

    def join(self, client, phone):
        details = {"full_name": "Dilnoza Yusupova", "phone": phone, "password": "tulip-garden-42"}
        self.post("auth/register/code", details, 202, client)
        self.post("auth/register/customer", {**details, "code": self.last_code(), "role": "SUPER_ADMIN"}, 201, client)

    def reserve(self, start, status=201, client=None, **changes):
        return self.ask("post", f"{VISITS}/", {
            "business": self.business.slug, "service": self.service.pk, "starts_at": start.isoformat(),
            "name": "Dilnoza", **changes,
        }, status, client or self.guest)

    def times(self, day=None, **params):
        body = self.ask("get", f"businesses/{self.business.slug}/availability/",
                        {"service": self.service.pk, **params}, client=Client())
        return [t[11:16] for d in body["days"] if d["date"] == str(day or self.day) for t in d["times"]]

    def act(self, pk, action, status=200, reason="", client=None):
        return self.ask("post", f"owner/appointments/{pk}/", {"action": action, "reason": reason}, status, client)

    def employee(self, name="Malika", **changes):
        return self.ask("post", f"{OWNER}/{self.pk}/employees/", {"name": name, **changes}, 201)["id"]

    def visited(self, client=None, status="COMPLETED", days=1):
        """A visit that took place."""
        customer = self.customer
        if client:
            phone = client.get("/api/v1/auth/session/").json()["user"]["phone_number"]
            customer = User.objects.get(phone_number=phone)
        start = timezone.now() - timedelta(days=days)
        return Appointment.objects.create(
            business=self.business, customer=customer, customer_name="Dilnoza", service=self.service,
            service_names=self.service.names, price=1, resource=f"b{self.pk}", status=status,
            starts_at=start, ends_at=start + timedelta(minutes=45),
        )


class AvailabilityTests(Booking, BusinessTestCase):
    def setUp(self):
        super().setUp()
        self.open_booking()

    def test_times_respect_hours_break_and_length(self):
        times = self.times()
        self.assertEqual((times[0], times[-1]), ("09:00", "19:00"))
        self.assertIn("12:00", times)
        self.assertNotIn("12:30", times)  # Would run into the break.
        self.assertNotIn("13:30", times)
        self.assertIn("14:00", times)
        sunday = self.day + timedelta(days=(6 - self.day.weekday()) % 7)
        self.assertEqual(self.times(sunday), [])

    def test_notice_and_window(self):
        body = self.ask("get", f"businesses/{self.business.slug}/availability/", {"service": self.service.pk})
        self.assertEqual(len(body["days"]), 31)
        soonest = min(t for d in body["days"] for t in d["times"])
        self.assertGreaterEqual(datetime.fromisoformat(soonest), timezone.now() + timedelta(hours=2))
        PlatformSetting.objects.update_or_create(key="platform", defaults={"value": {"booking_window": 7}})
        far = self.day + timedelta(days=14)
        self.assertEqual(self.reserve(at(far, 10), 409)["code"], "slot_taken")

    def test_past_midnight(self):
        BusinessWorkingHour.objects.filter(business=self.business, weekday=self.day.weekday()).update(
            closes_at=1560, break_start=None, break_end=None
        )
        self.assertIn("23:30", self.times())
        self.assertIn("01:00", self.times(self.day + timedelta(days=1)))
        self.reserve(at(self.day + timedelta(days=1), 1))

    def test_blocks_and_switch(self):
        path = f"{OWNER}/{self.pk}/blocks/"
        block = self.ask("post", path, {"starts_at": at(self.day, 9).isoformat(),
                                        "ends_at": at(self.day, 12).isoformat()}, 201)
        self.assertEqual(self.times()[0], "12:00")
        self.assertEqual(self.reserve(at(self.day, 10), 409)["code"], "slot_taken")
        self.ask("post", path, {"starts_at": at(self.day, 9).isoformat(), "ends_at": at(self.day, 8).isoformat()}, 400)
        self.ask("delete", f"{path}{block['id']}/", status=404, client=self.rival)
        self.ask("delete", f"{path}{block['id']}/", status=204)
        self.assertEqual(self.times()[0], "09:00")
        self.ask("patch", f"{OWNER}/{self.pk}/bookings/", {"accepts_bookings": False}, 204)
        self.assertEqual(self.times(), [])
        self.assertEqual(self.reserve(at(self.day, 10), 409)["code"], "bookings_closed")

    def test_two_specialists_take_two_visits_at_once(self):
        first, second = self.employee(), self.employee("Nigora")
        other = Client()
        self.join(other, "+998935550002")
        third = Client()
        self.join(third, "+998935550003")
        one = self.reserve(at(self.day, 10))
        two = self.reserve(at(self.day, 10), client=other)
        self.assertEqual({one["employee_name"], two["employee_name"]}, {"Malika", "Nigora"})
        self.reserve(at(self.day, 10), 409, third)
        self.reserve(at(self.day, 10, 30), 409, third)  # Overlaps, does not only equal.
        self.assertNotIn("10:00", self.times())
        self.assertIn("11:00", self.times(employee=first))
        self.reserve(at(self.day, 11), client=third, employee=second)
        self.assertNotIn("11:00", self.times(employee=second))
        self.assertIn("11:00", self.times(employee=first))
        # Someone with a visit ahead cannot be deleted.
        answer = self.ask("delete", f"{OWNER}/{self.pk}/employees/{second}/", status=409)
        self.assertEqual(answer["code"], "employee_booked")

    def test_specialist_only_does_assigned_services_in_own_hours(self):
        extra = BusinessService.objects.create(
            business=self.business, name_uz="Boʻyash", price=1, duration_minutes=60)
        malika = self.employee(services=[extra.pk], working_hours=[
            {"weekday": self.day.weekday(), "opens_at": 600, "closes_at": 720}])
        self.assertEqual(self.times(employee=malika), [])
        self.reserve(at(self.day, 10), 409, employee=malika)
        self.service = extra
        self.assertEqual(self.times(), ["10:00", "10:30", "11:00"])


class BookingTests(Booking, AdminTestCase):
    def setUp(self):
        super().setUp()
        self.open_booking()

    def test_request_confirm_complete(self):
        visit = self.reserve(at(self.day, 10), note="Uzun soch")
        self.assertEqual((visit["status"], visit["price"], visit["can_cancel"]), ("PENDING", 150000, True))
        self.assertEqual(DailyStat.objects.get(kind="BOOKING").count, 1)
        message = Notification.objects.get(user=self.owner, kind="BOOKING_REQUESTED")
        self.assertEqual(message.data["customer"], "Dilnoza")
        self.assertNotIn("10:00", self.times())
        listed = self.ask("get", "owner/appointments/", {"status": "PENDING"})["results"][0]
        self.assertEqual((listed["customer_phone"], listed["note"]), ("+998935550001", "Uzun soch"))
        self.assertEqual(self.act(visit["id"], "complete", 409)["code"], "wrong_status")
        self.act(visit["id"], "confirm")
        self.assertEqual(self.act(visit["id"], "complete", 409)["code"], "not_started")
        self.assertTrue(Notification.objects.filter(user=self.customer, kind="BOOKING_CONFIRMED").exists())
        Appointment.objects.update(starts_at=timezone.now() - timedelta(hours=1), ends_at=timezone.now())
        self.assertEqual(self.act(visit["id"], "complete")["status"], "COMPLETED")
        self.act(visit["id"], "cancel", 409, "x")

    def test_price_is_copied(self):
        visit = self.reserve(at(self.day, 10))
        self.patch(self.pk, {"services": [{"name_uz": "Boshqa", "price": 990000, "duration_minutes": 30}]})
        mine = self.ask("get", f"{VISITS}/", {"when": "upcoming"}, client=self.guest)["results"][0]
        self.assertEqual((mine["id"], mine["price"], mine["service_names"]["ru"]), (visit["id"], 150000, "Стрижка"))

    def test_refusal_frees_the_time_and_needs_a_reason(self):
        visit = self.reserve(at(self.day, 10))
        self.assertEqual(self.codes(self.act(visit["id"], "decline", 400)), [("reason", "required")])
        self.act(visit["id"], "decline", reason="Usta taʼtilda")
        self.assertIn("10:00", self.times())
        text = self.ask("get", "notifications/", {"language": "en"}, client=self.guest)["results"][0]["text"]
        self.assertIn("Usta taʼtilda", text)

    def test_customer_cancels_until_the_limit(self):
        visit = self.reserve(at(self.day, 10))
        self.act(visit["id"], "confirm")
        self.ask("delete", f"{VISITS}/{visit['id']}/", status=404)  # Not theirs.
        soon = timezone.now() + timedelta(hours=2)
        Appointment.objects.update(starts_at=soon, ends_at=soon + timedelta(minutes=45))
        answer = self.ask("delete", f"{VISITS}/{visit['id']}/", status=409, client=self.guest)
        self.assertEqual(answer["code"], "too_late_to_cancel")
        later = timezone.now() + timedelta(hours=5)
        Appointment.objects.update(starts_at=later, ends_at=later + timedelta(minutes=45))
        self.ask("delete", f"{VISITS}/{visit['id']}/", status=204, client=self.guest)
        self.assertTrue(Appointment.objects.get().cancelled_by_customer)
        self.assertTrue(Notification.objects.filter(user=self.owner, kind="BOOKING_WITHDRAWN").exists())

    def test_who_may_book_and_see(self):
        self.reserve(at(self.day, 10), 401, Client())
        self.reserve(at(self.day, 10), 403, self.admin)
        self.assertEqual(self.reserve(at(self.day, 10), 409, self.client)["code"], "own_business")
        visit = self.reserve(at(self.day, 10), client=self.rival)  # Another owner is a customer here.
        self.act(visit["id"], "confirm", 404, client=self.rival)
        self.act(visit["id"], "confirm", 403, client=self.guest)
        self.assertEqual(self.ask("get", "owner/appointments/", client=self.rival)["count"], 0)
        self.ask("get", "owner/appointments/", status=403, client=self.guest)
        span = {"start": str(self.day), "end": str(self.day)}
        self.ask("get", f"{OWNER}/{self.pk}/calendar/", span, 404, self.rival)
        self.assertEqual(len(self.ask("get", f"{OWNER}/{self.pk}/calendar/", span)["appointments"]), 1)
        self.assertEqual(self.ask("get", "admin/appointments/", client=self.admin)["count"], 1)
        self.ask("get", "admin/appointments/", status=403)
        self.assertEqual(self.ask("get", "owner/appointments/counts/")["PENDING"], 1)

    def test_five_open_visits_at_most(self):
        for hour in (9, 10, 11, 14, 15):
            self.reserve(at(self.day, hour))
        self.assertEqual(self.reserve(at(self.day, 16), 409)["code"], "too_many_bookings")

    def test_only_offered_times(self):
        self.reserve(at(self.day, 10, 7), 409)
        self.reserve(at(self.day, 3), 409)
        self.reserve(timezone.now() - timedelta(days=1), 409)
        self.reserve(at(self.day, 10), 409, service=999999)

    def test_worker(self):
        missed = self.reserve(at(self.day, 10))["id"]
        Appointment.objects.filter(pk=missed).update(
            starts_at=timezone.now() - timedelta(minutes=1), ends_at=timezone.now() + timedelta(hours=1))
        forgotten = self.visited(status="CONFIRMED", days=3)
        tomorrow = self.visited(status="CONFIRMED", days=-0.5)
        for _ in range(2):  # Repeating it changes nothing.
            run_all()
        states = dict(Appointment.objects.values_list("pk", "status"))
        self.assertEqual(states, {missed: "DECLINED", forgotten.pk: "COMPLETED", tomorrow.pk: "CONFIRMED"})
        kinds = sorted(Notification.objects.filter(user=self.customer).values_list("kind", flat=True))
        self.assertEqual(kinds, ["BOOKING_REMINDER", "BOOKING_UNANSWERED", "REVIEW_INVITED"])

    def test_the_database_refuses_an_overlap(self):
        first = self.visited(status="CONFIRMED")
        with self.assertRaises(IntegrityError), transaction.atomic():
            self.visited(status="PENDING")
        first.status = "CANCELLED"
        first.save()
        self.visited(status="PENDING")


class RaceTests(TransactionTestCase):
    """Real transactions on separate connections."""

    def test_one_time_goes_to_one_customer(self):
        call_command("load_reference_data", verbosity=0, stdout=open("/dev/null", "w"))
        business = Business.objects.create(
            name="Race", slug="race", category=BusinessCategory.objects.first(), publication_status="PUBLISHED")
        BusinessLocation.objects.create(
            business=business, district=District.objects.first(), address="1", point="POINT(69.27 41.31)")
        for weekday in range(7):
            BusinessWorkingHour.objects.create(business=business, weekday=weekday, opens_at=540, closes_at=1200)
        service = BusinessService.objects.create(
            business=business, name_uz="Soch", price=1, duration_minutes=60)
        BusinessEmployee.objects.create(business=business, name="Malika")
        users = [
            User.objects.create_customer(phone_number=f"+99893555000{n}", full_name="A B", password="x",
                                         phone_verified_at=timezone.now())
            for n in range(8)
        ]
        start = at(timezone.localdate() + timedelta(days=3), 10)

        def attempt(user):
            try:
                book(user, business.pk, service.pk, None, start, "A B", "")
                return "booked"
            except BookingConflict as error:
                return error.get_codes()
            finally:
                connection.close()

        with ThreadPoolExecutor(8) as pool:
            results = list(pool.map(attempt, users))
        self.assertEqual(sorted(results), ["booked", *["slot_taken"] * 7])
        self.assertEqual(Appointment.objects.count(), 1)


