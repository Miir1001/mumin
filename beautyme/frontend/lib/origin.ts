import type { Coordinates } from "@/types/business";

/**
 * The visitor's position, kept in a session cookie so server-rendered pages can
 * measure distances. Rounded to about 100 m: enough to sort by, no more.
 */
export const ORIGIN_COOKIE = "bm_origin";

/** The slug of the chosen city. */
export const CITY_COOKIE = "bm_city";

export const serializeOrigin = ({ lat, lng }: Coordinates) => `${lat.toFixed(3)},${lng.toFixed(3)}`;

export function parseOrigin(value: string | undefined): Coordinates | null {
  const match = /^(-?\d{1,2}\.\d{3}),(-?\d{1,3}\.\d{3})$/.exec(value ?? "");
  return match ? { lat: Number(match[1]), lng: Number(match[2]) } : null;
}
