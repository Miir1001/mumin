export type StepId = "identity" | "location" | "contact" | "services" | "media" | "hours";
export type MediaKind = "LOGO" | "COVER" | "INTERIOR" | "PORTFOLIO";
export type OwnerMedia = { id: number; kind: MediaKind; url: string; width: number; height: number };
export type OwnerService = {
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
};
