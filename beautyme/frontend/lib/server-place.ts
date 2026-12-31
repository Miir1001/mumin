import { cookies } from "next/headers";
import type { Locale } from "@/i18n/routing";
import type { PlaceOptions } from "@/components/discovery/filter-panel";
import { getCategories, getCities } from "@/lib/api";
import { launchCity } from "@/lib/locations";
import { CITY_COOKIE, ORIGIN_COOKIE, parseOrigin } from "@/lib/origin";

/** The city the visitor chose, or the first one, and the position they shared. */
export async function getPlace(locale: Locale) {
  const [jar, cities] = await Promise.all([cookies(), getCities(locale).catch(() => [])]);
  const wanted = jar.get(CITY_COOKIE)?.value;
  const city = cities.find((c) => c.slug === wanted) ?? cities[0] ?? launchCity(locale);
  return { city, cities, origin: parseOrigin(jar.get(ORIGIN_COOKIE)?.value) };
}

/** What a visitor can choose in the current city, or in the city of the given district. */
export async function getPlaceOptions(locale: Locale, district?: string): Promise<PlaceOptions> {
  const { city: chosen, cities } = await getPlace(locale);
  const city = cities.find((c) => c.districts.some((d) => d.slug === district)) ?? chosen;
  return { categories: await getCategories(locale, city.slug).catch(() => []), districts: city.districts, city, cities };
}
