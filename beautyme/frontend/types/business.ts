import type { Placement } from "@/types/billing";

export type Coordinates = { lat: number; lng: number };

export type Category = { slug: string; name: string; businessCount: number; children: { slug: string; name: string }[] };

export type District = Coordinates & { slug: string; name: string; city: string; cityName: string };

/** `bounds` is west, south, east, north. */
export type City = Coordinates & { slug: string; name: string; bounds: [number, number, number, number]; districts: District[] };

export type BusinessService = {
  id: number;
  name: string;
  description: string;
  /** Price in UZS. */
  price: number;
  minutes: number;
};

/** Minutes since midnight: opening, closing and optionally a break. Null means closed. */
export type DayHours =
  | readonly [open: number, close: number]
  | readonly [open: number, close: number, breakStart: number, breakEnd: number]
  | null;

/** A published business with its names already in the visitor's language. */
export type Business = {
  slug: string;
  name: string;
  category: string;
  categoryName: string;
  districtName: string;
  city: string;
  cityName: string;
  location: Coordinates;
  distanceKm: number;
  /** Null until the business has reviews. */
  rating: number | null;
  reviewCount: number;
  coverUrl: string;
  services: BusinessService[];
  /** Monday first. */
  hours: DayHours[];
  isIdentityVerified: boolean;
  /** Paid placement. Must always be rendered with a visible label. */
  isSponsored: boolean;
  /** The paid position it holds in this very list, or empty. */
  promotedIn: Placement | "";
  /** Fictional record from the development seed. */
  isSample: boolean;
  /** A real business from open map data that its owner has not confirmed. */
  isUnclaimed: boolean;
};

/** What only the profile page shows. */
export type BusinessProfile = Business & {
  description: string;
  address: string;
  /** +998XXXXXXXXX, or empty. */
  phone: string;
  /** Usernames without @. */
  telegram: string;
  instagram: string;
  website: string;
  /** The same business on Google Maps, or empty. */
  googlePlaceId: string;
  logoUrl: string;
  photos: string[];
  /** Without services listed, a person does all of them. */
  employees: { id: number; name: string; specialty: string; services: number[] }[];
  acceptsBookings: boolean;
  offers: { id: number; title: string; text: string; validUntil: string }[];
};
