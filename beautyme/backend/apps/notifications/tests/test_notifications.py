import re
from datetime import timedelta
from unittest.mock import patch

from django.core import mail
from django.test import override_settings
from django.utils import timezone

from apps.accounts.models import User
from apps.administration.tests.test_administration import AdminTestCase
from apps.appointments.tests.test_booking import Booking, at
from apps.billing.models import BusinessSubscription
from apps.notifications.channels import Undeliverable
from apps.notifications.models import Delivery, Notification
from apps.notifications.service import deliver_next, notify
from apps.notifications.sms import SmsUnavailable
from apps.notifications.texts import TEXTS, render
from apps.tasks import run_all
from apps.translation import LANGUAGES

BOT = {"BOT": "beautyme_bot", "TOKEN": "token", "WEBHOOK_SECRET": "hook-secret"}


@override_settings(SMS_PROVIDER="console", EMAIL_HOST="mail.test", TELEGRAM=BOT)
class NotificationTests(Booking, AdminTestCase):
    def setUp(self):
        super().setUp()
        self.open_booking()
        Notification.objects.all().delete()
        self.texts = []
        self.sms = patch("apps.notifications.service.send_sms", lambda phone, text: self.texts.append((phone, text)))
        self.sms.start()
        self.addCleanup(self.sms.stop)

    def deliver(self):
        while deliver_next():
            pass

    def test_every_text_in_every_language(self):
        data = {"business": "Gulnoza", "service": {"uz": "Soch", "ru": "Стрижка", "en": "Cut"}, "rating": 5,
                "when": "2026-07-01T05:00:00+00:00", "note": "2026", "customer": "D", "amount": 149000,
                "plan": {"uz": "Pro", "ru": "Pro", "en": "Pro"}, "campaign": "Summer"}
        for kind in TEXTS:
            seen = {render(kind, data, language)[0] for language in LANGUAGES}
            self.assertEqual(len(seen), 3, kind)
            self.assertTrue(all("Gulnoza" in text and "{" not in text for text in seen), kind)
        self.assertIn("01.07.2026 10:00", render("BOOKING_CONFIRMED", data, "ru")[0])

    def test_booking_is_texted_in_the_readers_language(self):
        User.objects.filter(pk=self.owner.pk).update(language="ru")
        visit = self.reserve(at(self.day, 10))
        self.assertEqual(self.texts, [])  # Sending is the worker's job.
        self.deliver()
        self.assertEqual(len(self.texts), 1)
        self.assertEqual(self.texts[0][0], self.owner.phone_number)
        self.assertIn("Новый запрос на запись", self.texts[0][1])
        self.ask("patch", "auth/account/", {"notify_sms": False}, client=self.guest)
        self.act(visit["id"], "confirm")
        self.deliver()
        self.assertEqual(len(self.texts), 1)
        self.assertEqual(self.ask("get", "auth/session/", client=self.guest)["user"]["unread"], 1)
        self.ask("post", "notifications/", status=204, client=self.guest)
        self.assertEqual(self.ask("get", "auth/session/", client=self.guest)["user"]["unread"], 0)
        self.assertEqual(self.ask("get", "notifications/")["count"], 1)  # The owner's own only.

    def test_retries_then_gives_up(self):
        def fail(phone, text):
            raise SmsUnavailable()

        with patch("apps.notifications.service.send_sms", fail):
            self.reserve(at(self.day, 10))
            self.deliver()
            row = Delivery.objects.get()
            self.assertEqual((row.status, row.attempts), ("PENDING", 1))
            self.assertGreater(row.due_at, timezone.now())
            for _ in range(6):
                Delivery.objects.update(due_at=timezone.now())
                self.deliver()
        row.refresh_from_db()
        self.assertEqual((row.status, row.attempts), ("FAILED", 5))

    def test_late_messages_are_dropped(self):
        self.reserve(at(self.day, 10))
        Notification.objects.update(created_at=timezone.now() - timedelta(days=1))
        self.deliver()
        self.assertEqual((self.texts, Delivery.objects.get().status), ([], "FAILED"))

    def test_email_only_after_confirmation(self):
        self.ask("patch", "auth/account/", {"email": "dilnoza@example.com"}, client=self.guest)
        self.customer.refresh_from_db()
        notify([self.customer], "REVIEW_INVITED", business="Gulnoza")
        self.deliver()
        self.assertEqual(mail.outbox, [])
        self.ask("post", "auth/email/", status=204, client=self.guest)
        token = re.search(r"token=(\S+)", mail.outbox[0].body).group(1)
        self.ask("post", "auth/email/confirm/", {"token": token + "x"}, 400)
        self.ask("post", "auth/email/confirm/", {"token": token}, 204)
        self.customer.refresh_from_db()
        notify([self.customer], "REVIEW_INVITED", business="Gulnoza")
        self.deliver()
        self.assertEqual(mail.outbox[1].to, ["dilnoza@example.com"])
        # A new address starts over, and the old link does not confirm it.
        self.ask("patch", "auth/account/", {"email": "other@example.com"}, client=self.guest)
        self.ask("post", "auth/email/confirm/", {"token": token}, 400)
        self.assertFalse(self.ask("get", "auth/session/", client=self.guest)["user"]["email_verified"])

    def test_telegram(self):
        link = self.ask("post", "notifications/telegram/", client=self.guest)["url"]
        self.assertTrue(link.startswith("https://t.me/beautyme_bot?start="))
        update = {"message": {"text": f"/start {link.split('=')[1]}", "chat": {"id": 777, "type": "private"}}}

        def hook(data, secret, status=200):
            response = self.client.post("/api/v1/telegram/webhook", data, content_type="application/json",
                                        headers={"X-Telegram-Bot-Api-Secret-Token": secret})
            self.assertEqual(response.status_code, status)

        hook(update, "wrong", 403)
        hook([], "hook-secret")
        self.customer.refresh_from_db()
        self.assertIsNone(self.customer.telegram_chat_id)
        hook(update, "hook-secret")
        hook({"message": {**update["message"], "chat": {"id": 778, "type": "private"}}}, "hook-secret")  # Used up.
        self.customer.refresh_from_db()
        self.assertEqual(self.customer.telegram_chat_id, 777)
        notify([self.customer], "BOOKING_CONFIRMED", business="Gulnoza")
        self.assertEqual([d.channel for d in Delivery.objects.all()], ["TELEGRAM"])  # Instead of an SMS.
        with patch("apps.notifications.service.send_telegram", side_effect=Undeliverable("403", final=True)):
            self.deliver()
        self.customer.refresh_from_db()
        self.assertIsNone(self.customer.telegram_chat_id)  # The bot was blocked.
        self.assertEqual(Delivery.objects.get().status, "FAILED")

    def test_events_reach_the_right_people(self):
        kinds = lambda user: list(  # noqa: E731
            Notification.objects.filter(user=user).order_by("id").values_list("kind", flat=True))
        change = self.request_change(self.pk, "NAME", {"name": "Gulnoza Lux"})["id"]
        self.assertEqual(kinds(self.founder), ["ADMIN_CHANGE"])
        self.decide(change, "approve")
        self.state_of(self.pk, "suspend", "Shikoyat")
        self.state_of(self.pk, "restore", "Hal boʻldi")
        self.state_of(self.pk, "publish", "Hal boʻldi")
        self.buy()
        self.campaign()
        self.assertEqual(kinds(self.owner),
                         ["CHANGE_APPROVED", "BUSINESS_SUSPENDED", "BUSINESS_PUBLISHED", "PAYMENT_CONFIRMED"])
        self.assertEqual(kinds(self.founder), ["ADMIN_CHANGE", "ADMIN_CAMPAIGN"])
        BusinessSubscription.objects.update(ends_at=timezone.now() + timedelta(days=2))
        run_all()
        BusinessSubscription.objects.update(ends_at=timezone.now() - timedelta(hours=1),
                                            starts_at=timezone.now() - timedelta(days=30))
        run_all()
        run_all()
        self.assertEqual(kinds(self.owner)[-2:], ["PLAN_ENDING", "PLAN_ENDED"])
        self.assertEqual(kinds(self.customer), [])

    def state_of(self, pk, action, note):
        self.call("post", f"admin/businesses/{pk}/status/", {"action": action, "note": note})
