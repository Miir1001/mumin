import { distanceKm } from "@/lib/locations";
import { isOpenAt } from "@/lib/hours";
import type { Business, CategoryId, Coordinates, DistrictId } from "@/types/business";

export type SortKey = "nearest" | "rating" | "price";

export type DiscoveryFilters = {
  query: string;
  category: CategoryId | null;
  district: DistrictId | null;
  openNow: boolean;
  sort: SortKey;
};

/** Lower-cases and drops the apostrophe variants people type for oʻ, gʻ and ʼ. */
export function normalize(text: string): string {
  return text.toLowerCase().replace(/[ʻʼ‘’'`´]/g, "").replace(/ё/g, "е").trim();
}

export function lowestPrice(business: Business): number {
  return Math.min(...business.services.map((s) => s.price));
}

/**
 * In-memory stand-in for the search API. `describe` returns every localized
 * string a business should be findable by.
 */
export function findBusinesses(
  businesses: Business[],
  filters: DiscoveryFilters,
  origin: Coordinates,
  now: number | null,
  describe: (business: Business) => string,
): Business[] {
  const words = normalize(filters.query).split(/\s+/).filter(Boolean);
  const matches = businesses.filter((b) => {
    if (filters.category && b.category !== filters.category) return false;
    if (filters.district && b.district !== filters.district) return false;
    if (filters.openNow && now !== null && !isOpenAt(b.hours, now)) return false;
    const text = normalize(describe(b));
    return words.every((word) => text.includes(word));
  });

  const compare: Record<SortKey, (a: Business, b: Business) => number> = {
    nearest: (a, b) => distanceKm(origin, a.location) - distanceKm(origin, b.location),
    rating: (a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount,
    price: (a, b) => lowestPrice(a) - lowestPrice(b),
  };
  return matches.sort(compare[filters.sort]);
}
