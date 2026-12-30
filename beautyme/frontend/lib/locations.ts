import type { Locale } from "@/i18n/routing";
import type { City, Coordinates } from "@/types/business";

/** Beyond this distance from its centre a visitor is treated as being outside a city. */
const CITY_RADIUS_KM = 40;

const LAUNCH_NAMES: Record<Locale, string> = { uz: "Toshkent", ru: "Ташкент", en: "Tashkent" };

/** The default, and what pages fall back to while the list of cities cannot be loaded. */
export const launchCity = (locale: Locale): City => ({
  slug: "tashkent", name: LAUNCH_NAMES[locale], lat: 41.3111, lng: 69.2797, bounds: [69.16, 41.23, 69.37, 41.385], districts: [],
});

/** A box around the districts, with room for their edges. */
export function boundsOf(places: Coordinates[]): City["bounds"] {
  const lats = places.map((p) => p.lat);
  const lngs = places.map((p) => p.lng);
  return [Math.min(...lngs) - 0.02, Math.min(...lats) - 0.015, Math.max(...lngs) + 0.02, Math.max(...lats) + 0.015];
}

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/** The visitor's position if it is in this city, else null: distances then start at the centre. */
export const originIn = (origin: Coordinates | null, city: Coordinates) =>
  (origin && distanceKm(origin, city) <= CITY_RADIUS_KM ? origin : null);
