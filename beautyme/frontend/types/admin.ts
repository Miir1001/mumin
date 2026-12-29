import type { ChangeRequest, OwnerBusiness } from "@/types/owner";
import type { Income, PlanCode } from "@/types/billing";
import type { Locale } from "@/i18n/routing";

export type Names = Record<Locale, string>;
export type Texts = Partial<Names>;
export type Page<T> = { count: number; page: number; page_count: number; results: T[] };
export type Status = OwnerBusiness["publication_status"] | "DELETED";

export type AdminBusiness = OwnerBusiness & {
  owners: { id: number; full_name: string; phone_number: string; ownership_role: "PRIMARY" | "MANAGER" }[];
  flags: { reason: "DUPLICATE" | "COPIED_PHOTO" | "PROHIBITED_CONTENT"; details: string; created_at: string; resolved_at: string | null }[];
  is_sample: boolean;
  created_at: string;
  published_at: string | null;
};

export type BusinessRow = {
  id: number; name: string; slug: string; category_names: Names; district_names: Names | null; owner_name: string | null;
  publication_status: Status; is_withheld: boolean; is_phone_verified: boolean; is_identity_verified: boolean;
  is_ownership_verified: boolean; is_sample: boolean; created_at: string; plan: PlanCode;
};

export type Overview = {
  businesses: Record<"total" | "published" | "draft" | "unpublished" | "suspended" | "phone_verified" | "identity_verified" | "new", number>;
  users: Record<"owners" | "new_owners" | "customers" | "new_customers", number>;
  withheld: number;
  change_requests: number;
  campaigns: number;
  reviews: number;
  reports: number;
  bookings: { total: number; new: number };
  income: Income;
};

export type OwnerAccount = {
  id: number; full_name: string; phone_number: string; email: string; phone_verified_at: string | null; is_active: boolean;
  created_at: string; businesses: { id: number; name: string; role: "PRIMARY" | "MANAGER"; publication_status: Status }[];
};

type NamedItem = { id: number; slug: string; name_uz: string; name_ru: string; name_en: string };
export type AdminCategory = NamedItem & { parent: number | null; keywords: string; position: number; is_active: boolean; business_count: number };
export type AdminDistrict = NamedItem & { lat: number; lng: number; business_count: number };
export type AdminCity = NamedItem & { is_active: boolean; districts: AdminDistrict[] };

export type AdminChangeRequest = ChangeRequest & { requested_by_name: string; requested_by_phone: string; is_priority: boolean };

export type AuditEntry = {
  id: number; action: string; target_type: string; target_id: string; target_label: string; note: string; created_at: string;
  changes: Record<string, { old: unknown; new: unknown }>;
};

export type SectionKey = "banners" | "nearby" | "picks" | "featured" | "rankings" | "nails" | "recent" | "partner";
/** The API leaves out texts that were never filled in. */
export type Banner = { title: Texts; body: Texts; action: Texts; link: string; is_visible: boolean };
export type Homepage<Pick = string> = {
  hero_title: Texts; hero_subtitle: Texts; banners: Banner[]; featured: Pick[];
  sections: { key: SectionKey; is_visible: boolean }[];
};
export type AdminHomepage = Homepage<number> & { featured_names: Record<string, string> };
export type Platform = { contact_email: string; support_phone: string; min_description: number; min_photos: number } & BookingRules;
export type BookingRules = {
  booking_notice: number; booking_window: number; booking_cancel: number; review_window: number; reviews_checked_first: boolean;
};
export type Site = { platform: Platform; homepage: Homepage };
