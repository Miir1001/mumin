import base64
import json
from datetime import timedelta

from django.test import Client, override_settings
from django.utils import timezone

from apps.administration.tests.test_administration import AdminTestCase
from apps.billing.click import signature
from apps.billing.models import (
    AdCampaign,
    BusinessSubscription,
    Payment,
    ProviderTransaction,
    SubscriptionPlan,
)
from apps.billing.payments import BillingConflict, confirm, refund
from apps.businesses.models import Business, BusinessOwner
from apps.businesses.tests.test_onboarding import OWNER, BusinessTestCase

PAYME = {"MERCHANT_ID": "merchant", "KEY": "payme-secret"}
CLICK = {"SERVICE_ID": "77", "MERCHANT_ID": "88", "SECRET_KEY": "click-secret"}


class Shop:
    """Shared steps. Mixed into test cases that have an owner with a public listing."""

    def open_shop(self):
        self.pk = self.complete()
        self.post(f"{OWNER}/{self.pk}/publish")
        self.business = Business.objects.get(pk=self.pk)

    def ask(self, method, path, data=None, status=200, client=None):
        options = {} if method == "get" else {"content_type": "application/json"}
        response = getattr(client or self.client, method)(f"/api/v1/{path}", data or {}, **options)
        self.assertEqual(response.status_code, status, response.content)
        return response.json() if response.content else None

    def order(self, plan="PRO", period="MONTH", status=201, client=None):
        return self.ask("post", f"{OWNER}/{self.pk}/subscription/", {"plan": plan, "period": period}, status, client)

    def buy(self, plan="PRO", period="MONTH"):
        return confirm(self.order(plan, period)["id"], "MANUAL").subscription

    def state(self, client=None):
        return self.ask("get", "owner/subscriptions/", client=client)[0]

    def campaign(self, placement="FEATURED", start=None, status=201, **changes):
        start = start or timezone.localdate()
        return self.ask("post", f"{OWNER}/{self.pk}/campaigns/",
                        {"placement": placement, "name": "New year", "start": str(start), **changes}, status)

    def approved(self, **options):
        pk = self.campaign(**options)["id"]
        AdCampaign.objects.filter(pk=pk).update(status="APPROVED")
        return pk

    def search(self, **params):
        return Client().get("/api/v1/businesses/", params).json()["results"]


class SubscriptionTests(Shop, BusinessTestCase):
    def setUp(self):
        super().setUp()
        self.open_shop()

    def test_an_order_switches_nothing_on(self):
        payment = self.order()
        self.assertEqual((payment["amount"], payment["status"]), (149_000, "PENDING"))
        self.assertEqual(self.state()["plan"], "FREE")
        self.assertFalse(BusinessSubscription.objects.exists())
        # The browser cannot report success: there is no such field and no such endpoint in production.
        self.ask("post", f"owner/payments/{payment['id']}/test/", status=409)
        self.ask("patch", f"owner/payments/{payment['id']}/", {"status": "PAID"}, 405)
        self.assertEqual(self.search()[0]["is_sponsored"], False)

    def test_test_provider_works_in_development_only(self):
        payment = self.order()["id"]
        with self.assertRaises(BillingConflict):
            confirm(payment, "TEST")
        with override_settings(DEBUG=True):
            self.ask("post", f"owner/payments/{payment}/test/", status=204)
        self.assertEqual(self.state()["plan"], "PRO")

    def test_paid_plan_promotes_until_it_ends(self):
        self.buy()
        self.assertEqual(self.state()["plan"], "PRO")
        shown = self.search()[0]
        self.assertEqual((shown["is_sponsored"], shown["promoted_in"]), (True, "FEATURED"))
        self.assertEqual(self.search(category="hair")[0]["promoted_in"], "CATEGORY")
        self.assertEqual(self.search(q="soch olish")[0]["promoted_in"], "")
        BusinessSubscription.objects.update(starts_at=timezone.now() - timedelta(31), ends_at=timezone.now())
        self.assertEqual((self.state()["plan"], self.search()[0]["is_sponsored"]), ("FREE", False))

    def test_confirming_twice_gives_one_subscription(self):
        payment = self.order()["id"]
        confirm(payment, "PAYME")
        confirm(payment, "PAYME")
        self.assertEqual(BusinessSubscription.objects.count(), 1)
        with self.assertRaises(BillingConflict):
            confirm(payment, "CLICK")

    def test_same_order_is_reused_and_another_replaces_it(self):
        first, again, other = self.order(), self.order(), self.order("PLUS")
        self.assertEqual(first["id"], again["id"])
        self.assertEqual(Payment.objects.get(pk=first["id"]).status, "CANCELLED")
        self.assertEqual(other["status"], "PENDING")
        SubscriptionPlan.objects.filter(code="PLUS").update(monthly_price=400_000)
        self.assertEqual(self.order("PLUS")["amount"], 400_000)

    def test_renewal_follows_the_running_plan(self):
        first, second = self.buy(), self.buy()
        self.assertEqual(second.starts_at, first.ends_at)
        self.assertEqual(self.state()["next"]["plan"], "PRO")
        self.assertEqual(self.order(status=409)["code"], "already_queued")

    def test_upgrade_starts_now_and_keeps_the_unused_value(self):
        old = self.buy()
        BusinessSubscription.objects.update(
            starts_at=timezone.now() - timedelta(15), ends_at=timezone.now() + timedelta(15)
        )
        new = self.buy("PLUS")
        self.assertEqual(self.state()["plan"], "PLUS")
        # 15 days at 149 000 / 30 buy 7.47 days at 299 000 / 30.
        self.assertAlmostEqual((new.ends_at - new.starts_at) / timedelta(1), 30 + 15 * 149 / 299, places=2)
        old.refresh_from_db()
        self.assertEqual(old.replaced_by, new)

        with self.assertRaises(BillingConflict):
            refund(old.payment_id)
        refund(new.payment_id)
        old.refresh_from_db()
        self.assertEqual(self.state()["plan"], "PRO")
        self.assertAlmostEqual((old.ends_at - timezone.now()) / timedelta(1), 15, places=2)

    def test_downgrade_waits_for_the_paid_time(self):
        plus = self.buy("PLUS")
        pro = self.buy("PRO")
        self.assertEqual((self.state()["plan"], pro.starts_at), ("PLUS", plus.ends_at))
        # Refunding the first one lets the next start at once.
        refund(plus.payment_id)
        BusinessSubscription.objects.filter(pk=pro.pk).update(starts_at=timezone.now())
        self.assertEqual(self.state()["plan"], "PRO")

    def test_refund_of_a_running_plan_moves_the_next_one_forward(self):
        plus, pro = self.buy("PLUS"), self.buy("PRO")
        refund(plus.payment_id)
        pro.refresh_from_db()
        self.assertAlmostEqual((pro.starts_at - timezone.now()).total_seconds(), 0, delta=5)
        self.assertAlmostEqual((pro.ends_at - pro.starts_at) / timedelta(1), 30, places=4)

    def test_cancelling_keeps_the_paid_time(self):
        path = f"{OWNER}/{self.pk}/subscription/"
        self.ask("patch", path, {"is_cancelled": True}, 409)
        self.buy()
        BusinessSubscription.objects.update(ends_at=timezone.now() + timedelta(3))
        self.assertTrue(self.state()["renew_soon"])
        self.ask("patch", path, {"is_cancelled": True}, 204)
        state = self.state()
        self.assertEqual((state["plan"], state["is_cancelled"], state["renew_soon"]), ("PRO", True, False))

    def test_only_the_primary_owner_of_a_public_listing_buys(self):
        self.order(status=404, client=self.rival)
        payment = self.order()["id"]
        self.ask("get", f"owner/payments/{payment}/", status=404, client=self.rival)
        self.ask("get", f"owner/payments/{payment}/", status=401, client=Client())
        self.assertEqual(self.ask("get", "owner/payments/", client=self.rival)["count"], 0)
        rival = BusinessOwner.objects.create(
            business=self.business, user_id=self.rival.session["_auth_user_id"], ownership_role="MANAGER"
        )
        self.assertEqual(self.order(status=409, client=self.rival)["code"], "primary_only")
        rival.delete()
        Business.objects.update(publication_status="UNPUBLISHED")
        self.assertEqual(self.order(status=409)["code"], "not_published")
        with self.assertRaises(BillingConflict):
            confirm(payment, "PAYME")

    def test_plan_limits(self):
        path = f"{OWNER}/{self.pk}"
        offer = {"title": "20% off", "valid_until": str(timezone.localdate() + timedelta(9))}
        self.assertEqual(self.ask("post", f"{path}/offers/", offer, 409)["code"], "plan_required")
        self.assertEqual(self.ask("post", f"{path}/managers/", {"phone": "907654321"}, 409)["code"], "too_many_managers")
        self.assertEqual(self.ask("get", f"{path}/")["max_photos"], 10)
        self.buy("PLUS")
        self.assertEqual(self.ask("get", f"{path}/")["max_photos"], 60)
        self.ask("post", f"{path}/offers/", offer, 201)
        self.ask("post", f"{path}/offers/", {**offer, "valid_until": "2020-01-01"}, 400)
        self.assertEqual(len(self.ask("post", f"{path}/managers/", {"phone": "907654321"})["managers"]), 1)
        self.ask("get", f"{path}/", client=self.rival)
        self.ask("post", f"{path}/managers/", {"phone": "901234567"}, 409, self.rival)
        public = f"businesses/{self.business.slug}/"
        self.assertEqual(self.ask("get", public)["offers"][0]["title"], "20% off")

        # After the plan ends the offer hides, and access can still be taken away.
        BusinessSubscription.objects.update(starts_at=timezone.now() - timedelta(31), ends_at=timezone.now())
        self.assertEqual(self.ask("get", public)["offers"], [])
        manager = self.rival.session["_auth_user_id"]
        self.ask("delete", f"{path}/managers/{manager}/", status=204)
        self.ask("get", f"{path}/", status=404, client=self.rival)

    def test_offers_are_checked_like_other_texts(self):
        self.buy()
        self.ask("post", f"{OWNER}/{self.pk}/offers/",
                 {"title": "Casino night", "valid_until": str(timezone.localdate())}, 201)
        self.business.refresh_from_db()
        self.assertEqual(self.business.publication_status, "UNPUBLISHED")


class CampaignTests(Shop, BusinessTestCase):
    def setUp(self):
        super().setUp()
        self.open_shop()

    def test_runs_only_when_approved_and_paid(self):
        pk = self.campaign()["id"]
        self.assertEqual(self.ask("post", f"owner/campaigns/{pk}/", status=409)["code"], "not_payable")
        AdCampaign.objects.update(status="APPROVED")
        self.assertFalse(self.search()[0]["is_sponsored"])
        payment = self.ask("post", f"owner/campaigns/{pk}/", status=201)
        self.assertFalse(self.search()[0]["is_sponsored"])
        confirm(payment["id"], "CLICK")
        self.assertEqual(self.search()[0]["promoted_in"], "FEATURED")
        row = AdCampaign.objects.get()
        self.assertEqual(row.ends_at - row.starts_at, timedelta(days=7))
        self.ask("delete", f"owner/campaigns/{pk}/", status=409)
        refund(payment["id"])
        self.assertFalse(self.search()[0]["is_sponsored"])

    def test_each_product_promotes_in_its_own_place(self):
        for placement in ("MAP", "SEARCH", "HOMEPAGE"):
            confirm(self.ask("post", f"owner/campaigns/{self.approved(placement=placement)}/", status=201)["id"], "CLICK")
        listed = self.search()[0]
        self.assertEqual((listed["is_sponsored"], listed["promoted_in"]), (True, ""))
        self.assertEqual(self.search(q="soch")[0]["promoted_in"], "SEARCH")
        self.assertEqual(self.search(placement="HOMEPAGE")[0]["promoted_in"], "HOMEPAGE")
        on_map = Client().get("/api/v1/businesses/map/", {"bbox": "69,41,70,42"}).json()["results"]
        self.assertEqual(on_map[0]["promoted_in"], "MAP")
        self.assertEqual({b["promoted_in"] for b in self.search(sort="rating", q="soch")}, {""})

    def test_dates(self):
        today = timezone.localdate()
        self.campaign(start=today - timedelta(1), status=400)
        self.campaign(start=today + timedelta(3))
        errors = self.campaign(start=today + timedelta(9), status=400)["errors"]
        self.assertEqual(errors[0]["code"], "campaign_overlap")
        self.campaign(start=today + timedelta(10))
        self.campaign("MAP", start=today + timedelta(3))

    def test_cancelled_campaign_cannot_be_paid(self):
        pk = self.approved()
        payment = self.ask("post", f"owner/campaigns/{pk}/", status=201)["id"]
        self.ask("delete", f"owner/campaigns/{pk}/", status=404, client=self.rival)
        self.ask("delete", f"owner/campaigns/{pk}/", status=204)
        with self.assertRaises(BillingConflict):
            confirm(payment, "PAYME")


@override_settings(PAYME=PAYME, CLICK=CLICK, SITE_URL="https://beauty.example")
class WebhookTests(Shop, BusinessTestCase):
    def setUp(self):
        super().setUp()
        self.open_shop()
        self.payment = self.order()["id"]
        self.site = Client(enforce_csrf_checks=True)

    def payme(self, method, key="payme-secret", **params):
        token = base64.b64encode(f"Paycom:{key}".encode()).decode()
        response = self.site.post(
            "/api/v1/payments/payme", json.dumps({"id": 5, "method": method, "params": params}),
            content_type="application/json", headers={"Authorization": f"Basic {token}"},
        )
        self.assertEqual(response.status_code, 200)
        body = response.json()
        return body.get("result") or body["error"]["code"]

    def opened(self, number="a1", amount=14_900_000):
        return self.payme("CreateTransaction", id=number, time=1_700_000_000_000, amount=amount,
                          account={"order_id": str(self.payment)})

    def test_payme_pays_once(self):
        account = {"order_id": str(self.payment)}
        self.assertEqual(self.payme("CheckPerformTransaction", amount=14_900_000, account=account), {"allow": True})
        created = self.opened()
        self.assertEqual((created["state"], self.opened()), (1, created))
        self.assertEqual(self.state()["plan"], "FREE")
        done = self.payme("PerformTransaction", id="a1")
        self.assertEqual((done["state"], self.payme("PerformTransaction", id="a1")), (2, done))
        self.assertEqual((self.state()["plan"], BusinessSubscription.objects.count()), ("PRO", 1))
        self.assertEqual(self.payme("CheckTransaction", id="a1")["perform_time"], done["perform_time"])
        rows = self.payme("GetStatement", **{"from": 1_600_000_000_000, "to": 1_800_000_000_000})["transactions"]
        self.assertEqual([(r["id"], r["amount"]) for r in rows], [("a1", 14_900_000)])
        self.assertEqual(self.opened("a2"), -31051)

        back = self.payme("CancelTransaction", id="a1", reason=5)
        self.assertEqual((back["state"], self.payme("CancelTransaction", id="a1", reason=5)), (-2, back))
        self.assertEqual((self.state()["plan"], Payment.objects.get().status), ("FREE", "REFUNDED"))

    def test_payme_refuses(self):
        self.assertEqual(self.payme("CreateTransaction", key="wrong"), -32504)
        self.assertEqual(self.opened(amount=100), -31001)
        self.assertEqual(self.payme("CheckPerformTransaction", amount=1, account={"order_id": "x"}), -31050)
        self.assertEqual(self.payme("PerformTransaction", id="nope"), -31003)
        self.assertEqual(self.payme("Nope"), -32601)
        self.assertEqual(self.payme("CheckTransaction", account=[1]), -32600)
        self.opened()
        self.assertEqual(self.opened("a2"), -31052)
        with override_settings(PAYME={"MERCHANT_ID": "", "KEY": ""}):
            self.assertEqual(self.payme("CheckTransaction", key="", id="a1"), -32504)
        self.assertEqual(self.state()["plan"], "FREE")

    def test_payme_transaction_times_out(self):
        self.opened()
        ProviderTransaction.objects.update(created_at=timezone.now() - timedelta(hours=13))
        self.assertEqual(self.payme("PerformTransaction", id="a1"), -31008)
        late = self.payme("CheckTransaction", id="a1")
        self.assertEqual((late["state"], late["reason"], self.state()["plan"]), (-1, 4, "FREE"))
        self.assertEqual(self.opened("a2")["state"], 1)

    def click(self, action, sign=None, **changes):
        data = {"click_trans_id": "901", "service_id": "77", "merchant_trans_id": str(self.payment),
                "merchant_prepare_id": "", "amount": "149000", "action": str(action), "error": "0",
                "error_note": "", "sign_time": "2026-12-29 12:00:00", **changes}
        data["sign_string"] = sign or signature(data)
        response = self.site.post("/api/v1/payments/click", data)
        self.assertEqual(response.status_code, 200)
        return response.json()

    def test_click_pays_once(self):
        prepared = self.click(0)
        self.assertEqual((prepared["error"], self.state()["plan"]), (0, "FREE"))
        number = str(prepared["merchant_prepare_id"])
        done = self.click(1, merchant_prepare_id=number)
        self.assertEqual((done["error"], str(done["merchant_confirm_id"])), (0, number))
        self.assertEqual(self.state()["plan"], "PRO")
        self.assertEqual(self.click(1, merchant_prepare_id=number)["error"], -4)
        self.assertEqual(self.click(0, click_trans_id="902")["error"], -4)
        self.assertEqual(BusinessSubscription.objects.count(), 1)

    def test_click_refuses(self):
        for error, options in (
            (-1, {"sign": "0" * 32}), (-1, {"service_id": "78"}), (-2, {"amount": "1000"}),
            (-5, {"merchant_trans_id": "999999"}), (-8, {"amount": "x"}),
        ):
            self.assertEqual(self.click(0, **options)["error"], error)
        self.assertEqual(self.click(1, merchant_prepare_id="1")["error"], -6)
        self.assertEqual(self.click(2)["error"], -3)
        with override_settings(CLICK={**CLICK, "SECRET_KEY": ""}):
            self.assertEqual(self.click(0)["error"], -1)
        number = str(self.click(0)["merchant_prepare_id"])
        # Click could not charge the card.
        self.assertEqual(self.click(1, merchant_prepare_id=number, error="-5017")["error"], -9)
        self.assertEqual(self.click(1, merchant_prepare_id=number)["error"], -9)
        self.assertEqual(self.state()["plan"], "FREE")

    def test_two_providers_cannot_both_be_paid(self):
        self.opened()
        number = str(self.click(0)["merchant_prepare_id"])
        self.click(1, merchant_prepare_id=number)
        self.assertEqual(self.payme("PerformTransaction", id="a1"), -31008)
        self.assertEqual(BusinessSubscription.objects.count(), 1)

    def test_checkout_address(self):
        path = f"owner/payments/{self.payment}/"
        self.assertEqual(self.ask("get", path)["providers"], ["PAYME", "CLICK"])
        url = self.ask("post", f"{path}checkout/", {"provider": "PAYME", "language": "ru"})["url"]
        text = base64.b64decode(url.rsplit("/", 1)[1]).decode()
        self.assertEqual(text, f"m=merchant;ac.order_id={self.payment};a=14900000;l=ru;"
                               f"c=https://beauty.example/ru/business/payments/{self.payment}?returned=1")
        self.assertIn("amount=149000", self.ask("post", f"{path}checkout/", {"provider": "CLICK"})["url"])
        Payment.objects.update(created_at=timezone.now() - timedelta(hours=25))
        self.assertEqual(self.ask("get", path)["status"], "EXPIRED")
        self.ask("post", f"{path}checkout/", {"provider": "CLICK"}, 409)
        self.assertEqual(self.opened(), -31051)


class AdminBillingTests(Shop, AdminTestCase):
    state = AdminTestCase.state

    def setUp(self):
        super().setUp()
        self.open_shop()

    def test_prices_and_plans(self):
        plan = next(p for p in self.call("get", "admin/plans/") if p["code"] == "PRO")
        self.call("patch", f"admin/plans/{plan['id']}/", {"monthly_price": 0}, 400)
        self.call("patch", f"admin/plans/{plan['id']}/", {"monthly_price": 159_000, "code": "PLUS"})
        self.assertEqual(self.last().changes, {"monthly_price": {"old": 149_000, "new": 159_000}})
        self.assertEqual(self.order()["amount"], 159_000)
        free = SubscriptionPlan.objects.get(code="FREE").pk
        for change in ({"monthly_price": 5}, {"is_active": False}, {"placements": ["MAP"]}):
            self.call("patch", f"admin/plans/{free}/", change, 400)
        self.call("patch", f"admin/plans/{plan['id']}/", {"is_active": False})
        self.assertEqual(self.order(status=409)["code"], "plan_unavailable")
        self.assertEqual([p["code"] for p in Client().get("/api/v1/plans/").json()], ["FREE", "PLUS"])

    def test_bank_transfer_and_refund(self):
        pk = self.order()["id"]
        Payment.objects.update(created_at=timezone.now() - timedelta(days=3))
        self.call("post", f"admin/payments/{pk}/confirm/", {}, 400)
        self.call("post", f"admin/payments/{pk}/confirm/", {"note": "Transfer 81"})
        self.assertEqual((self.last().action, self.last().note), ("payment.confirm", "Transfer 81"))
        self.call("post", f"admin/payments/{pk}/confirm/", {"note": "again"}, 409)
        overview = self.call("get", "admin/overview/")["income"]
        self.assertEqual(overview, {"subscriptions": 149_000, "ads": 0, "active_subscriptions": 1,
                                    "monthly_recurring": 149_000})
        self.assertEqual(self.call("get", "admin/subscriptions/", {"status": "active"})["count"], 1)
        self.assertEqual(self.call("get", "admin/businesses/", {"plan": "PRO"})["results"][0]["plan"], "PRO")
        self.call("post", f"admin/payments/{pk}/refund/", {"note": "Sent back"})
        self.assertEqual(self.call("get", "admin/overview/")["income"]["subscriptions"], 0)
        self.assertEqual(self.call("get", "admin/payments/", {"q": "901234567", "status": "REFUNDED"})["count"], 1)

    def test_test_payments_are_not_revenue(self):
        with override_settings(DEBUG=True):
            self.ask("post", f"owner/payments/{self.order()['id']}/test/", status=204)
        income = self.call("get", "admin/analytics/")["income"]
        self.assertEqual((income["subscriptions"], income["active_subscriptions"]), (0, 0))

    def test_campaign_decisions(self):
        pk = self.campaign()["id"]
        act = lambda action, note="", status=200: self.call("post", f"admin/campaigns/{pk}/", {"action": action, "note": note}, status)  # noqa: E731
        self.assertEqual(self.call("get", "admin/overview/")["campaigns"], 1)
        act("suspend", "x", 409)
        act("reject", "", 400)
        self.assertEqual(act("approve")["phase"], "AWAITING_PAYMENT")
        confirm(self.ask("post", f"owner/campaigns/{pk}/", status=201)["id"], "PAYME")
        self.assertEqual(self.call("get", "admin/campaigns/", {"status": "RUNNING"})["count"], 1)
        act("suspend", "Misleading name")
        self.assertFalse(self.search()[0]["is_sponsored"])
        AdCampaign.objects.update(suspended_at=timezone.now() - timedelta(days=2),
                                  starts_at=timezone.now() - timedelta(days=3), ends_at=timezone.now() + timedelta(days=4))
        self.assertEqual(act("resume")["phase"], "RUNNING")
        # The two paused days come back.
        self.assertAlmostEqual((AdCampaign.objects.get().ends_at - timezone.now()) / timedelta(1), 6, places=2)
        act("terminate", "Broke the rules")
        self.assertFalse(self.search()[0]["is_sponsored"])
        self.assertEqual(self.last().action, "campaign.terminate")
