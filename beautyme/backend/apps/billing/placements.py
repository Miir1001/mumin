"""What a business gets for its money. The only place that decides who is promoted."""

from django.db.models import (
    BooleanField,
    Case,
    CharField,
    DateTimeField,
    Exists,
    ExpressionWrapper,
    Max,
    OuterRef,
    Q,
    Subquery,
    Value,
    When,
)
from django.db.models.functions import Coalesce

from .models import AdCampaign, BusinessSubscription, SubscriptionPlan


def _paid(kind: str | None = None, business: str = "pk") -> Q:
    """True for a business with a running campaign, or a running plan, that includes `kind`."""
    campaigns = AdCampaign.objects.running().filter(business=OuterRef(business))
    plans = BusinessSubscription.objects.running().filter(business=OuterRef(business))
    if kind:
        campaigns = campaigns.filter(placement=kind)
        plans = plans.filter(plan__placements__contains=[kind])
    else:
        plans = plans.exclude(plan__placements=[])
    return Exists(campaigns) | Exists(plans)


def with_placements(found, kinds: list[str]):
    """Adds is_sponsored (paid anywhere) and promoted_in (paid for this very list)."""
    return found.annotate(
        is_sponsored=ExpressionWrapper(_paid(), output_field=BooleanField()),
        promoted_in=Case(
            *[When(_paid(kind), then=Value(kind)) for kind in kinds],
            default=Value(""), output_field=CharField(),
        ),
    )


def with_plan(found):
    """Adds plan_code and paid_until, for tables and the owner's list."""
    mine = BusinessSubscription.objects.filter(business=OuterRef("pk"))
    return found.annotate(
        plan_code=Coalesce(
            Subquery(mine.running().values("plan__code")[:1]), Value("FREE"), output_field=CharField()
        ),
        paid_until=Subquery(
            mine.unfinished().order_by().values("business").annotate(last=Max("ends_at")).values("last"),
            output_field=DateTimeField(),
        ),
    )


def plan_of(business) -> SubscriptionPlan:
    running = BusinessSubscription.objects.running().filter(business=business).select_related("plan")
    row = running.first()
    return row.plan if row else SubscriptionPlan.objects.get(code=SubscriptionPlan.Code.FREE)
