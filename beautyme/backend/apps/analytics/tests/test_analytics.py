from datetime import timedelta
from unittest.mock import patch

from django.test import Client
from django.utils import timezone

from apps.administration.tests.test_administration import AdminTestCase
from apps.analytics.models import DailyStat
from apps.billing.models import AdCampaign
from apps.billing.payments import confirm
from apps.billing.tests.test_billing import Shop
from apps.businesses.models import Business
from apps.categories.models import BusinessCategory


class AnalyticsTests(Shop, AdminTestCase):
    def setUp(self):
        super().setUp()
        self.open_shop()
        self.visitor = Client(enforce_csrf_checks=True)

    def send(self, *events, client=None, status=204, agent="A"):
        """Each event is (kind) or (kind, placement)."""
        self.ask("post", "events/", {"events": [
            {"business": self.business.slug, "kind": kind, "placement": placement} for kind, placement in events
        ]}, status, _With(client or self.visitor, agent))

    def report(self, days=30, status=200, client=None):
        return self.ask("get", f"owner/businesses/{self.pk}/analytics/", {"days": days}, status, client)

    def test_counts_visitors_once(self):
        self.send(("VIEW", ""), ("PHONE", ""), ("APPEARANCE", ""))
        self.send(("VIEW", ""))
        self.send(("VIEW", ""), agent="B")
        totals = self.report()["totals"]
        self.assertEqual((totals["view"], totals["phone"], totals["appearance"], totals["contacts"]), (2, 1, 1, 1))
        later = timezone.now().timestamp() + 1900
        with patch("apps.analytics.tracking.time.time", return_value=later):
            self.send(("VIEW", ""))
        self.assertEqual(self.report()["totals"]["view"], 3)

    def test_ignores_owners_the_admin_and_strangers_businesses(self):
        self.send(("VIEW", ""), client=self.client)
        self.send(("VIEW", ""), client=self.admin)
        self.ask("post", "events/", {"events": [{"business": "nothing", "kind": "VIEW"}]}, 204, Client())
        self.ask("post", "events/", {"events": [{"business": "x", "kind": "PAID"}]}, 400, Client())
        self.ask("post", "events/", {"events": []}, 400, Client())
        Business.objects.filter(pk=self.pk).update(publication_status="UNPUBLISHED")
        self.send(("VIEW", ""))
        self.assertFalse(DailyStat.objects.exists())

    def test_campaign_counts_only_its_own_place(self):
        confirm(self.ask("post", f"owner/campaigns/{self.approved()}/", status=201)["id"], "PAYME")
        self.send(("APPEARANCE", "FEATURED"), ("PREVIEW", "FEATURED"), ("APPEARANCE", "SEARCH"), ("PHONE", "FEATURED"))
        row = AdCampaign.objects.get()
        self.assertEqual((row.impressions, row.clicks), (1, 1))
        # Two places on one page are still one person seeing the business.
        self.assertEqual(self.report()["totals"]["appearance"], 1)

    def test_plan_decides_how_much_is_shown(self):
        self.send(("VIEW", ""))
        free = self.report(days=90)
        self.assertEqual((free["days"], free["series"], free["peers"]), (30, None, None))
        self.buy("PRO")
        pro = self.report(days=7)
        self.assertEqual((len(pro["series"]), pro["series"][-1]["views"], pro["peers"]), (7, 1, None))
        self.assertEqual(len(self.report(days=365)["series"]) in (12, 13), True)
        self.report(days=8, status=400)
        self.report(status=404, client=self.rival)
        self.buy("PLUS")
        self.assertIsNone(self.report()["peers"])
        for number in range(5):
            peer = Business.objects.create(name=f"P{number}", slug=f"p{number}", publication_status="PUBLISHED",
                                           category=BusinessCategory.objects.get(slug="hair"))
            DailyStat.objects.create(business=peer, date=timezone.localdate(), kind="VIEW", count=number * 10)
        self.assertEqual(self.report()["peers"], {"businesses": 5, "seen": 0, "opens": 20, "contacts": 0})

    def test_platform_report(self):
        self.send(("VIEW", ""), ("PHONE", ""))
        confirm(self.order("PLUS", "YEAR")["id"], "CLICK")
        report = self.call("get", "admin/analytics/", {"days": 30})
        self.assertEqual(report["businesses"], {"total": 1, "active": 1, "new": 1, "paid": 1, "free": 0})
        self.assertEqual(report["income"]["subscriptions"], 2_990_000)
        self.assertEqual(report["income"]["monthly_recurring"], round(2_990_000 / 365 * 30))
        self.assertEqual((len(report["months"]), report["months"][-1]["subscriptions"]), (12, 2_990_000))
        self.assertEqual(report["categories"][0]["names"]["en"], "Hair salons")
        self.assertEqual((report["districts"][0]["opens"], report["districts"][0]["contacts"]), (1, 1))
        self.assertEqual(report["users"]["owners"], 2)

    def test_old_days_are_left_out(self):
        DailyStat.objects.create(business=self.business, date=timezone.localdate() - timedelta(days=30), kind="VIEW", count=9)
        self.assertEqual(self.report()["totals"]["view"], 0)


class _With:
    """A client that sends its own browser name."""

    def __init__(self, client, agent):
        self.client, self.agent = client, agent

    def post(self, *args, **options):
        return self.client.post(*args, headers={"User-Agent": self.agent}, **options)
