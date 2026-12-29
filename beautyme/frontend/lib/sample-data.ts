import type { Business, BusinessService, CategoryId, DayHours, DistrictId, ServiceId } from "@/types/business";

/**
 * SAMPLE DATA. Every business, rating, price and view count here is fictional.
 * The UI labels these records as samples. Replace this module with API calls
 * when the backend is available; nothing else imports made-up values.
 */

const week = (open: number, close: number, sunday: DayHours = [open, close]): DayHours[] =>
  [...Array<DayHours>(6).fill([open * 60, close * 60]), sunday && [sunday[0] * 60, sunday[1] * 60]];

const svc = (id: ServiceId, thousands: number, minutes: number): BusinessService => ({
  id, price: thousands * 1000, minutes,
});

type Row = [
  name: string, category: CategoryId, district: DistrictId, lat: number, lng: number,
  rating: number, reviewCount: number, weeklyViews: number, addedOn: string,
  photo: string, hours: DayHours[], services: BusinessService[], sponsored?: boolean,
];

const rows: Row[] = [
  ["Atlas Hair Studio", "hair", "mirabad", 41.2945, 69.2801, 4.9, 214, 940, "2026-03-11", "hair-1", week(9, 21), [svc("haircut", 180, 60), svc("coloring", 650, 150), svc("styling", 220, 45)], true],
  ["Sozanda Salon", "hair", "yunusabad", 41.3562, 69.2874, 4.7, 156, 810, "2026-05-02", "hair-2", week(9, 20, [10, 18]), [svc("haircut", 140, 50), svc("coloring", 520, 140), svc("styling", 170, 40)]],
  ["Navo Beauty Room", "hair", "shaykhantahur", 41.3228, 69.2433, 4.6, 98, 655, "2026-07-19", "salon-1", week(10, 20, null), [svc("haircut", 120, 45), svc("styling", 150, 40)]],
  ["Oydin Hair Lab", "hair", "mirzoUlugbek", 41.3259, 69.3261, 4.8, 131, 720, "2026-12-08", "salon-2", week(9, 21), [svc("haircut", 160, 60), svc("coloring", 590, 150)]],
  ["Temir Barbershop", "barber", "yakkasaray", 41.2871, 69.2547, 4.9, 302, 1010, "2026-02-14", "barber-1", week(10, 22), [svc("haircut", 120, 45), svc("beardTrim", 70, 30), svc("hotShave", 90, 30)], true],
  ["Usta Barbers", "barber", "mirabad", 41.3021, 69.2741, 4.8, 187, 760, "2026-04-23", "barber-2", week(9, 23), [svc("haircut", 100, 40), svc("beardTrim", 60, 25)]],
  ["Chorsu Cut Club", "barber", "shaykhantahur", 41.3249, 69.2352, 4.6, 143, 590, "2026-08-30", "barber-3", week(8, 21), [svc("haircut", 70, 35), svc("beardTrim", 40, 20)]],
  ["North Line Barbers", "barber", "yunusabad", 41.3671, 69.2905, 4.7, 119, 540, "2026-12-01", "barber-4", week(10, 22, [11, 20]), [svc("haircut", 110, 45), svc("hotShave", 80, 30)]],
  ["Nafis Nails", "nails", "mirabad", 41.2978, 69.2872, 4.8, 176, 830, "2026-06-07", "nails-1", week(9, 21), [svc("manicure", 130, 60), svc("pedicure", 170, 75), svc("gelPolish", 180, 90)]],
  ["Gilos Nail Bar", "nails", "chilanzar", 41.2822, 69.2121, 4.7, 122, 610, "2026-09-15", "nails-2", week(10, 20), [svc("manicure", 90, 50), svc("gelPolish", 140, 80)]],
  ["Marvarid Studio", "nails", "mirzoUlugbek", 41.3318, 69.3342, 4.9, 88, 580, "2026-12-15", "nails-3", week(9, 20, null), [svc("manicure", 150, 60), svc("pedicure", 190, 75)]],
  ["Lola Nail Room", "nails", "yunusabad", 41.3601, 69.2792, 4.5, 64, 390, "2026-10-21", "nails-4", week(10, 21), [svc("manicure", 85, 50), svc("gelPolish", 130, 80)]],
  ["Zeb Makeup Atelier", "makeup", "yakkasaray", 41.2794, 69.2608, 4.8, 73, 470, "2026-11-04", "makeup-1", week(8, 19), [svc("eveningMakeup", 350, 75), svc("styling", 200, 45)]],
  ["Qalam Brows", "brows", "mirabad", 41.3052, 69.2901, 4.9, 109, 520, "2026-12-19", "brows-1", week(10, 20), [svc("browShaping", 90, 30), svc("lashExtensions", 280, 120)]],
  ["Shabnam Skin Studio", "skincare", "yashnabad", 41.2986, 69.3174, 4.7, 81, 430, "2026-10-02", "skincare-1", week(9, 19, null), [svc("facial", 250, 60), svc("peeling", 320, 45)]],
  ["Sokin Massage", "massage", "olmazor", 41.3465, 69.2198, 4.6, 95, 410, "2026-08-11", "massage-1", week(10, 22), [svc("massage", 220, 60), svc("backMassage", 140, 30)]],
  ["Hovuz Spa & Hammam", "spa", "yakkasaray", 41.2903, 69.2462, 4.8, 164, 880, "2026-05-27", "spa-1", week(9, 23), [svc("hammam", 300, 90), svc("bodyWrap", 380, 60), svc("massage", 260, 60)], true],
  ["Tiniq Beauty Clinic", "clinic", "mirzoUlugbek", 41.3187, 69.3088, 4.7, 57, 360, "2026-11-22", "clinic-1", week(9, 18, null), [svc("consultation", 150, 30), svc("peeling", 400, 45)]],
];

export const SAMPLE_BUSINESSES: Business[] = rows.map(
  ([name, category, district, lat, lng, rating, reviewCount, weeklyViews, addedOn, photo, hours, services, sponsored]) => {
    const slug = name.toLowerCase().replace(/[^a-z]+/g, "-");
    return {
      id: slug, slug, name, category, district, location: { lat, lng }, rating, reviewCount,
      weeklyViews, addedOn, photo, hours, services,
      isIdentityVerified: false, isSponsored: Boolean(sponsored), isSample: true,
    };
  },
);
