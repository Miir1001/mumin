import type { Locale } from "@/i18n/routing";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { selectableCategories } from "@/lib/filter-options";
import { distanceKm, launchCity } from "@/lib/locations";
import type { BusinessProfile, DayHours } from "@/types/business";
import type { OwnerBusiness } from "@/types/owner";

/** Shows a draft exactly as the public page will. */
export function draftToProfile(draft: OwnerBusiness, options: FilterOptions, locale: Locale): BusinessProfile {
  const photo = (kind: string) => draft.media.filter((m) => m.kind === kind).map((m) => m.url);
  const district = options.districts.find((d) => d.slug === draft.location?.district);
  const hours: DayHours[] = Array<DayHours>(7).fill(null);
  for (const day of draft.working_hours) {
    hours[day.weekday] = day.break_start !== null && day.break_end !== null
      ? [day.opens_at, day.closes_at, day.break_start, day.break_end]
      : [day.opens_at, day.closes_at];
  }
  const location = draft.location ?? district ?? launchCity(locale);
  return {
    slug: draft.slug, name: draft.name, category: draft.category,
    categoryName: selectableCategories(options.categories).find((c) => c.slug === draft.category)?.name ?? "",
    districtName: district?.name ?? "",
    city: district?.city ?? "", cityName: district?.cityName ?? "",
    location: { lat: location.lat, lng: location.lng },
    distanceKm: distanceKm(location, district ?? location),
    rating: null, reviewCount: 0, hours,
    services: draft.services.map((s) => ({
      id: s.id, name: s[`name_${locale}`] || s.name_uz, description: s.description, price: s.price, minutes: s.duration_minutes,
    })),
    isIdentityVerified: draft.is_identity_verified, isSponsored: false, promotedIn: "", isSample: false, isUnclaimed: false,
    description: draft.description, address: draft.location?.address ?? "", phone: draft.phone,
    telegram: draft.telegram, instagram: draft.instagram, website: draft.website,
    coverUrl: photo("COVER")[0] ?? "", logoUrl: photo("LOGO")[0] ?? "",
    photos: [...photo("INTERIOR"), ...photo("PORTFOLIO")], employees: [], offers: [], googlePlaceId: "", acceptsBookings: false,
  };
}
