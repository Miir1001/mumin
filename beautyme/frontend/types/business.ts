export type CategoryId =
  | "hair" | "barber" | "nails" | "makeup" | "brows"
  | "skincare" | "massage" | "spa" | "clinic";

export type DistrictId =
  | "mirabad" | "yunusabad" | "mirzoUlugbek" | "shaykhantahur"
  | "yakkasaray" | "chilanzar" | "yashnabad" | "olmazor"
  | "sergeli" | "bektemir" | "uchtepa" | "yangihayot";

export type ServiceId =
  | "haircut" | "coloring" | "styling" | "beardTrim" | "hotShave"
  | "manicure" | "pedicure" | "gelPolish" | "eveningMakeup"
  | "browShaping" | "lashExtensions" | "facial" | "peeling"
  | "massage" | "backMassage" | "hammam" | "bodyWrap" | "consultation";

export type Coordinates = { lat: number; lng: number };

export type BusinessService = {
  id: ServiceId;
  /** Price in UZS. */
  price: number;
  minutes: number;
};

/** Opening and closing time as minutes since midnight; null means closed. */
export type DayHours = readonly [open: number, close: number] | null;

export type Business = {
  id: string;
  slug: string;
  name: string;
  category: CategoryId;
  district: DistrictId;
  location: Coordinates;
  rating: number;
  reviewCount: number;
  services: BusinessService[];
  /** Monday first. */
  hours: DayHours[];
  photo: string;
  weeklyViews: number;
  addedOn: string;
  isIdentityVerified: boolean;
  /** Paid placement. Must always be rendered with a visible label. */
  isSponsored: boolean;
  /** Fictional record used until the API exists. */
  isSample: boolean;
};
