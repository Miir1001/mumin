import type { PlanCode } from "@/types/billing";

export type StepId = "identity" | "location" | "contact" | "services" | "media" | "hours";
export type MediaKind = "LOGO" | "COVER" | "INTERIOR" | "PORTFOLIO";
export type OwnerMedia = { id: number; kind: MediaKind; url: string; width: number; height: number };
export type OwnerService = {
  id: number;
  name_uz: string; name_ru: string; name_en: string; description: string; price: number; duration_minutes: number;
};
export type OwnerDay = {
  weekday: number; opens_at: number; closes_at: number; break_start: number | null; break_end: number | null;
};

/** A listing as its owner sees it. Mirrors OwnerBusinessSerializer. */
export type OwnerBusiness = {
  id: number;
  slug: string;
  publication_status: "DRAFT" | "PUBLISHED" | "UNPUBLISHED" | "SUSPENDED";
  is_withheld: boolean;
  is_phone_verified: boolean;
  is_identity_verified: boolean;
  is_ownership_verified: boolean;
  /** Why it was hidden or suspended. */
  status_note: string;
  name: string;
  category: string;
  description: string;
  /** Absent until the location step is saved. */
  location?: { district: string; address: string; lat: number; lng: number };
  phone: string;
  telegram: string;
  instagram: string;
  website: string;
  services: OwnerService[];
  working_hours: OwnerDay[];
  media: OwnerMedia[];
  missing: { step: StepId; code: string }[];
  updated_at: string;
  plan: PlanCode;
  /** Interior and portfolio photos together. */
  max_photos: number;
};

export type OwnerOffer = { id: number; title: string; text: string; valid_until: string };
export type OwnerManagers = { limit: number; managers: { id: number; full_name: string; phone: string }[] };

export type OwnerEmployee = {
  id: number; name: string; specialty: string; services: number[];
  /** Null follows the opening hours of the business. */
  working_hours: OwnerDay[] | null;
};

export type ChangeField = "NAME" | "LOCATION" | "PHONE" | "OWNERSHIP" | "IDENTITY";
export type ChangeRequest = {
  id: number; business_id: number; business_name: string; field_name: ChangeField;
  old_value: Record<string, string | number> | null; new_value: Record<string, string | number>;
  status: "PENDING" | "INFO_REQUESTED" | "APPROVED" | "REJECTED" | "CANCELLED";
  review_note: string; owner_note: string; created_at: string; reviewed_at: string | null;
};
