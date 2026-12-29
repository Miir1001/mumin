export type Coordinates = { lat: number; lng: number };

export type Category = { slug: string; name: string; businessCount: number };

export type District = Coordinates & { slug: string; name: string };

export type BusinessService = {
  id: number;
  name: string;
  /** Price in UZS. */
  price: number;
  minutes: number;
};

/** Opening and closing time as minutes since midnight; null means closed. */
export type DayHours = readonly [open: number, close: number] | null;

/** A published business with its names already in the visitor's language. */
export type Business = {
  slug: string;
  name: string;
  category: string;
  categoryName: string;
  districtName: string;
  location: Coordinates;
  distanceKm: number;
  /** Null until the business has reviews. */
  rating: number | null;
  reviewCount: number;
  coverUrl: string;
  services: BusinessService[];
  /** Monday first. */
  hours: DayHours[];
  isIdentityVerified: boolean;
  /** Paid placement. Must always be rendered with a visible label. */
  isSponsored: boolean;
  /** Fictional record from the development seed. */
  isSample: boolean;
};
