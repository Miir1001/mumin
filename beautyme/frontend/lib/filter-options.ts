import type { Locale } from "@/i18n/routing";
import { getCategories, getDistricts } from "@/lib/api";
import type { FilterOptions } from "@/components/discovery/filter-panel";

/** Empty lists on failure: the page still renders and Results shows the error. */
export async function getFilterOptions(locale: Locale): Promise<FilterOptions> {
  const [categories, districts] = await Promise.all([
    getCategories(locale).catch(() => []),
    getDistricts(locale).catch(() => []),
  ]);
  return { categories, districts };
}
