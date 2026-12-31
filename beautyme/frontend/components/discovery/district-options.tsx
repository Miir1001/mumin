import type { District } from "@/types/business";

/** Options for a select, grouped by city when there is more than one. */
export function DistrictOptions({ districts }: { districts: District[] }) {
  const cities = [...new Set(districts.map((d) => d.cityName))];
  const options = (list: District[]) => list.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>);
  if (cities.length < 2) return options(districts);
  return cities.map((city) => <optgroup key={city} label={city}>{options(districts.filter((d) => d.cityName === city))}</optgroup>);
}
