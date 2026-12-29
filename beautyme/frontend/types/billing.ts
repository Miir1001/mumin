import type { Locale } from "@/i18n/routing";

type Names = Record<Locale, string>;
export type PlanCode = "FREE" | "PRO" | "PLUS";
export type Placement = "FEATURED" | "CATEGORY" | "SEARCH" | "MAP" | "HOMEPAGE";
export type Period = "MONTH" | "YEAR";
export type Provider = "PAYME" | "CLICK" | "MANUAL" | "TEST";

export type PlanLimits = {
  placements: Placement[]; max_photos: number; advanced_analytics: boolean; insights: boolean; offers: boolean;
  manager_accounts: number; priority_support: boolean;
};
export type Plan = PlanLimits & {
  code: PlanCode; names: Names; descriptions: Names; monthly_price: number; yearly_price: number; is_active: boolean;
};
type NameFields = { name_uz: string; name_ru: string; name_en: string };
export type AdminPlan = PlanLimits & NameFields & {
  id: number; code: PlanCode; description_uz: string; description_ru: string; description_en: string;
  monthly_price: number; yearly_price: number; is_active: boolean;
};
export type Product = { placement: Placement; names: Names; days: number; price: number };
export type AdminProduct = NameFields & { id: number; placement: Placement; days: number; price: number; is_active: boolean };

export type SubscriptionState = {
  business_id: number; business_name: string; publication_status: "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  is_primary: boolean; plan: PlanCode; starts_at: string | null; ends_at: string | null;
  next: { plan: PlanCode; starts_at: string; ends_at: string } | null; is_cancelled: boolean; renew_soon: boolean;
};

export type CampaignPhase =
  | "PENDING" | "AWAITING_PAYMENT" | "SCHEDULED" | "RUNNING" | "FINISHED" | "REJECTED" | "SUSPENDED" | "TERMINATED" | "CANCELLED";
export type Campaign = {
  id: number; business_id: number; business_name: string; name: string; placement: Placement; days: number; price: number;
  requested_start: string; starts_at: string | null; ends_at: string | null; phase: CampaignPhase; review_note: string;
  impressions: number; clicks: number; created_at: string;
};

export type PaymentStatus = "PENDING" | "EXPIRED" | "PAID" | "CANCELLED" | "REFUNDED";
export type Payment = {
  id: number; business_id: number; business_name: string; plan: PlanCode | null; plan_names: Names | null; period: Period | "";
  campaign: string | null; placement: Placement | null; amount: number; status: PaymentStatus; provider: Provider | "";
  created_at: string; expires_at: string; paid_at: string | null; refunded_at: string | null;
};
export type AdminPayment = Payment & { payer_name: string; payer_phone: string; note: string; can_confirm: boolean };

export type SubscriptionStateName = "ACTIVE" | "SCHEDULED" | "EXPIRED" | "REPLACED" | "REFUNDED";
export type SubscriptionRow = {
  id: number; business_id: number; business_name: string; plan: PlanCode; period: Period; amount: number; provider: Provider;
  starts_at: string; ends_at: string; state: SubscriptionStateName; cancelled_at: string | null;
};

export type StatKind =
  | "view" | "preview" | "marker" | "appearance" | "map" | "phone" | "website" | "instagram" | "telegram" | "directions"
  /** Counted by the API itself. */
  | "booking" | "favorite";
export type Totals = Record<StatKind | "opens" | "contacts", number>;
export type BusinessReport = {
  days: number; start: string; end: string; plan: PlanCode; advanced: boolean; insights: boolean; unit: "day" | "week" | "month";
  totals: Totals; previous: Totals | null; series: { date: string; views: number; seen: number; contacts: number }[] | null;
  peers: { businesses: number; seen: number; opens: number; contacts: number } | null;
};

export type Income = { subscriptions: number; ads: number; active_subscriptions: number; monthly_recurring: number };
type PlaceRow = { names: Names; businesses: number; opens: number; contacts: number };
export type PlatformReport = {
  days: number; businesses: Record<"total" | "active" | "new" | "paid" | "free", number>; income: Income;
  users: Record<"customers" | "owners", number>; bookings: number;
  months: { month: string; subscriptions: number; ads: number; new_businesses: number; bookings: number }[];
  categories: PlaceRow[]; districts: PlaceRow[];
};
