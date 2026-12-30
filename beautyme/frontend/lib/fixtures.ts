import type { Business } from "@/types/business";

/** Fictional listings for the design-system page and tests. Nothing else imports this. */
const make = (name: string, category: string, categoryName: string, coverUrl: string, price: number, extra: Partial<Business> = {}): Business => ({
  slug: name.toLowerCase().replaceAll(" ", "-"), name, category, categoryName, coverUrl,
  districtName: "Mirabad", city: "tashkent", cityName: "Tashkent", location: { lat: 41.2945, lng: 69.2801 }, distanceKm: 1.8,
  rating: 4.8, reviewCount: 187, services: [{ id: price, name: "Signature service", description: "", price, minutes: 60 }],
  hours: Array<Business["hours"][number]>(7).fill([540, 1260]),
  isIdentityVerified: false, isSponsored: false, promotedIn: "", isSample: true, isUnclaimed: false, ...extra,
});

export const FIXTURES: Business[] = [
  make("Atlas Hair Studio", "hair", "Hair salons", "/images/hair-1.jpg", 180_000, { isSponsored: true }),
  make("Usta Barbers", "barber", "Barbershops", "/images/barber-2.jpg", 60_000),
  make("Nafis Nails", "nails", "Nail studios", "/images/nails-1.jpg", 130_000, { rating: null, reviewCount: 0 }),
  make("No Photo Yet", "massage", "Massage", "", 140_000),
];
