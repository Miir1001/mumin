import { cache } from "react";
import type { Locale } from "@/i18n/routing";
import { boundsOf } from "@/lib/locations";
import type { Site } from "@/types/admin";
import type { Placement, Plan } from "@/types/billing";
import type { Availability, ReviewPage } from "@/types/customer";
import type { Business, BusinessProfile, Category, City, DayHours } from "@/types/business";

type Names = Record<Locale, string>;

export type ApiBusiness = {
  slug: string; name: string; category: string; category_names: Names; district_names: Names; city: string; city_names: Names;
  lat: number; lng: number; distance_km: number; rating: number | null; review_count: number;
  cover_url: string; hours: DayHours[]; is_identity_verified: boolean; is_sponsored: boolean; promoted_in: Placement | ""; is_sample: boolean; is_unclaimed: boolean;
  services: { id: number; names: Names; description: string; price: number; duration_minutes: number }[];
};

type ApiProfile = ApiBusiness & {
  description: string; address: string; phone: string; telegram: string; instagram: string; website: string;
  google_place_id: string; logo_url: string; photos: string[]; employees: BusinessProfile["employees"];
  offers: { id: number; title: string; text: string; valid_until: string }[]; accepts_bookings: boolean;
};

export type Interpreted = {
  words: string[]; city: string | null; district: string | null; max_price: number | null; open: "now" | "today" | null; sort: string;
};

export type SearchResult = {
  count: number; page: number; pageCount: number; interpreted: Interpreted; results: Business[];
};

class ApiError extends Error {
  constructor(path: string, readonly status: number) {
    super(`API ${path} answered ${status}`);
  }
}

/** The server calls the backend directly; browsers go through the /api rewrite. */
const base = () => (typeof window === "undefined" ? process.env.API_URL ?? "http://127.0.0.1:8000" : "");

async function request<T>(path: string, params: Record<string, string> = {}, init: RequestInit = {}): Promise<T> {
  const query = new URLSearchParams(params).toString();
  const slash = typeof window === "undefined" ? "/" : "";
  const timeout = AbortSignal.timeout(8000);
  const response = await fetch(`${base()}/api/v1/${path}${slash}${query ? `?${query}` : ""}`, {
    ...init,
    signal: init.signal ? AbortSignal.any([init.signal, timeout]) : timeout,
  });
  if (!response.ok) throw new ApiError(path, response.status);
  return response.json();
}

export function toBusiness(raw: ApiBusiness, locale: Locale): Business {
  return {
    slug: raw.slug,
    name: raw.name,
    category: raw.category,
    categoryName: raw.category_names[locale],
    districtName: raw.district_names[locale],
    city: raw.city,
    cityName: raw.city_names[locale],
    location: { lat: raw.lat, lng: raw.lng },
    distanceKm: raw.distance_km,
    rating: raw.rating,
    reviewCount: raw.review_count,
    coverUrl: raw.cover_url,
    services: raw.services.map((s) => ({ id: s.id, name: s.names[locale], description: s.description, price: s.price, minutes: s.duration_minutes })),
    hours: raw.hours,
    isIdentityVerified: raw.is_identity_verified,
    isSponsored: raw.is_sponsored,
    promotedIn: raw.promoted_in,
    isSample: raw.is_sample,
    isUnclaimed: raw.is_unclaimed,
  };
}

export async function searchBusinesses(params: Record<string, string>, locale: Locale): Promise<SearchResult> {
  const data = await request<{ count: number; page: number; page_count: number; results: ApiBusiness[]; interpreted: Interpreted }>(
    "businesses", params, { cache: "no-store" },
  ).catch((error: unknown) => {
    // An old link to a page that no longer exists: show the first page.
    if (error instanceof ApiError && error.status === 404 && params.page) return null;
    throw error;
  });
  if (!data) return searchBusinesses({ ...params, page: "1" }, locale);
  return {
    count: data.count, page: data.page, pageCount: data.page_count, interpreted: data.interpreted,
    results: data.results.map((b) => toBusiness(b, locale)),
  };
}

export async function businessesInBounds(
  bounds: [number, number, number, number], params: Record<string, string>, locale: Locale, signal: AbortSignal,
) {
  const bbox = bounds.map((n) => n.toFixed(5)).join(",");
  const data = await request<{ count: number; results: ApiBusiness[]; city: string | null }>("businesses/map", { ...params, bbox }, { signal });
  return { count: data.count, city: data.city, results: data.results.map((b) => toBusiness(b, locale)) };
}

export type NameMatch = { slug: string; name: string; about: string; isSample: boolean };

/** Businesses whose name fits what has been typed so far. */
export async function businessNames(q: string, city: string, locale: Locale, signal: AbortSignal): Promise<NameMatch[]> {
  const found = await request<{ slug: string; name: string; category_names: Names; district_names: Names; city_names: Names; is_sample: boolean }[]>(
    "businesses/names", { q, city }, { signal },
  );
  return found.map((b) => ({
    slug: b.slug, name: b.name, isSample: b.is_sample,
    about: [b.category_names[locale], b.district_names[locale], b.city_names[locale]].join(", "),
  }));
}

/** Null when there is no such published business. */
export async function getBusiness(slug: string, locale: Locale): Promise<BusinessProfile | null> {
  const raw = await request<ApiProfile>(`businesses/${encodeURIComponent(slug)}`, {}, { cache: "no-store" }).catch((error: unknown) => {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  });
  return raw && {
    ...toBusiness(raw, locale),
    description: raw.description, address: raw.address, phone: raw.phone, telegram: raw.telegram,
    instagram: raw.instagram, website: raw.website, googlePlaceId: raw.google_place_id, logoUrl: raw.logo_url, photos: raw.photos, employees: raw.employees,
    // Nobody would answer a request to a fictional listing.
    acceptsBookings: raw.accepts_bookings && !raw.is_sample,
    offers: raw.offers.map(({ valid_until, ...offer }) => ({ ...offer, validUntil: valid_until })),
  };
}

/** Free times for the coming weeks. */
export const getAvailability = (slug: string, service: number, employee?: number | null) => request<Availability>(
  `businesses/${encodeURIComponent(slug)}/availability`, { service: String(service), ...(employee && { employee: String(employee) }) }, { cache: "no-store" },
);

export async function getReviews(slug: string, page = "1"): Promise<ReviewPage | null> {
  return request<ReviewPage>(`businesses/${encodeURIComponent(slug)}/reviews`, { page }, { cache: "no-store" }).catch((error: unknown) => {
    // An old link to a page that is gone. Anything else leaves the section out.
    if (error instanceof ApiError && error.status === 404 && page !== "1") return getReviews(slug);
    return null;
  });
}

/** Never cached between visits, so an edit by the Super Admin shows at once; `cache` shares one answer within a page. */
const reference: RequestInit = { cache: "no-store" };

/** Null on failure: the built-in texts are a fine homepage. */
export const getSite = cache(() => request<Site>("site", {}, reference).catch(() => null));

/** Null on failure: the page then leaves the prices out rather than showing old ones. */
export const getPlans = cache(() => request<Plan[]>("plans", {}, reference).catch(() => null));

export const getCategories = cache(async (locale: Locale, city?: string): Promise<Category[]> => {
  const data = await request<{ slug: string; names: Names; business_count: number; children: { slug: string; names: Names }[] }[]>("categories", city ? { city } : {}, reference);
  return data.map((c) => ({
    slug: c.slug, name: c.names[locale], businessCount: c.business_count,
    children: c.children.map((child) => ({ slug: child.slug, name: child.names[locale] })),
  }));
});

type ApiPlace = { slug: string; names: Names; lat: number; lng: number };

/** Active cities, the default first. */
export const getCities = cache(async (locale: Locale): Promise<City[]> => {
  const cities = await request<(ApiPlace & { districts: ApiPlace[] })[]>("locations", {}, reference);
  return cities.map(({ slug, names, lat, lng, districts }) => ({
    slug, name: names[locale], lat, lng, bounds: boundsOf([{ lat, lng }, ...districts]),
    districts: districts
      .map((d) => ({ slug: d.slug, name: d.names[locale], lat: d.lat, lng: d.lng, city: slug, cityName: names[locale] }))
      .sort((a, b) => a.name.localeCompare(b.name, locale)),
  }));
});
