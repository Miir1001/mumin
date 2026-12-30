import type { Locale } from "@/i18n/routing";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { getCategories, getCities } from "@/lib/api";
import type { Category } from "@/types/business";

/** Every district of every city. Empty lists on failure: the page still renders. */
export async function getFilterOptions(locale: Locale): Promise<FilterOptions> {
  const [categories, cities] = await Promise.all([
    getCategories(locale).catch(() => []),
    getCities(locale).catch(() => []),
  ]);
  return { categories, districts: cities.flatMap((c) => c.districts) };
}

/** Categories with their subcategories, as an owner can choose them. */
export const selectableCategories = (categories: Category[]) => categories.flatMap((c) => [
  { slug: c.slug, name: c.name }, ...c.children.map((child) => ({ slug: child.slug, name: `${c.name}: ${child.name}` })),
]);
