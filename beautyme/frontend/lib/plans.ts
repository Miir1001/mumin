/**
 * Proposed launch prices from the product spec. These become database records
 * edited by the Super Admin once the backend exists.
 */
export const PLANS = [
  { id: "free", price: 0, features: ["listing", "map", "services"] },
  { id: "pro", price: 149_000, features: ["featured", "gallery", "analytics"] },
  { id: "plus", price: 299_000, features: ["homepage", "mapCampaigns", "team"] },
] as const;
