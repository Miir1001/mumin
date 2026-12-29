import type { Coordinates, DistrictId } from "@/types/business";

/** Amir Temur Square: the reference point when no user location is known. */
export const TASHKENT_CENTRE: Coordinates = { lat: 41.3111, lng: 69.2797 };

/** Beyond this distance a visitor is treated as being outside Tashkent. */
export const CITY_RADIUS_KM = 40;

export const DISTRICTS: DistrictId[] = [
  "mirabad", "yunusabad", "mirzoUlugbek", "shaykhantahur",
  "yakkasaray", "chilanzar", "yashnabad", "olmazor",
  "sergeli", "bektemir", "uchtepa", "yangihayot",
];

export function distanceKm(a: Coordinates, b: Coordinates): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}
