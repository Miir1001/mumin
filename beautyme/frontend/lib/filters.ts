import type { Coordinates } from "@/types/business";

export const SORTS = ["recommended", "nearest", "rating", "reviews", "price", "newest"] as const;
export const RADII = ["1", "3", "5", "10"] as const;
export const RATINGS = ["4", "4.5", "4.8"] as const;
export const OPEN_MODES = ["now", "today"] as const;
/** min-max in UZS; an empty side is unlimited. */
export const PRICE_RANGES = ["-100000", "100000-200000", "200000-400000", "400000-"] as const;

export type SortKey = (typeof SORTS)[number];

export type Filters = {
  q?: string;
  category?: string;
  district?: string;
  radius?: (typeof RADII)[number];
  min_rating?: (typeof RATINGS)[number];
  price?: (typeof PRICE_RANGES)[number];
  open?: (typeof OPEN_MODES)[number];
  verified?: "true";
  sort?: SortKey;
  page?: string;
};

type Raw = Record<string, string | string[] | undefined>;

const oneOf = <T extends string>(value: string | undefined, allowed: readonly T[]) =>
  allowed.find((item) => item === value);
const slug = (value: string | undefined) => (value && /^[\w-]{1,50}$/.test(value) ? value : undefined);

/** Reads filters from a URL, dropping anything malformed instead of failing. */
export function parseFilters(raw: Raw | URLSearchParams): Filters {
  const get = (name: string) => {
    const value = raw instanceof URLSearchParams ? raw.get(name) ?? undefined : raw[name];
    return Array.isArray(value) ? value[0] : value;
  };
  const filters: Filters = {
    q: get("q")?.trim().slice(0, 120) || undefined,
    category: slug(get("category")),
    district: slug(get("district")),
    radius: oneOf(get("radius"), RADII),
    min_rating: oneOf(get("min_rating"), RATINGS),
    price: oneOf(get("price"), PRICE_RANGES),
    open: oneOf(get("open"), OPEN_MODES),
    verified: oneOf(get("verified"), ["true"] as const),
    sort: oneOf(get("sort"), SORTS),
    page: /^[1-9]\d{0,3}$/.test(get("page") ?? "") ? get("page") : undefined,
  };
  return Object.fromEntries(Object.entries(filters).filter(([, v]) => v !== undefined));
}

/** `path` with the filters as a query string. */
export function filterHref(path: string, filters: Filters): string {
  const query = new URLSearchParams(
    Object.entries(filters).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
  return query ? `${path}?${query}` : path;
}

export function toApiParams({ price, ...rest }: Filters, origin: Coordinates | null, city?: string): Record<string, string> {
  const [min, max] = price?.split("-") ?? [];
  return {
    ...rest,
    ...(city && { city }),
    ...(min && { min_price: min }),
    ...(max && { max_price: max }),
    ...(origin && { lat: String(origin.lat), lng: String(origin.lng) }),
  } as Record<string, string>;
}

/** Filters shown in the panel; the search text, sort and page are not counted. */
export const PANEL_KEYS = ["category", "district", "radius", "min_rating", "price", "open", "verified"] as const;

export const activeFilterCount = (filters: Filters) => PANEL_KEYS.filter((key) => filters[key]).length;
