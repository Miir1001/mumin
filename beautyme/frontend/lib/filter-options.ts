import type { Locale } from "@/i18n/routing";
import { getCategories, getDistricts } from "@/lib/api";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import type { Category } from "@/types/business";

/** Empty lists on failure: the page still renders and Results shows the error. */
export async function getFilterOptions(locale: Locale): Promise<FilterOptions> {
  const [categories, districts] = await Promise.all([
    getCategories(locale).catch(() => []),
    getDistricts(locale).catch(() => []),
  ]);
  return { categories, districts };
}

/** Categories with their subcategories, as an owner can choose them. */
export const selectableCategories = (categories: Category[]) => categories.flatMap((c) => [
  { slug: c.slug, name: c.name }, ...c.children.map((child) => ({ slug: child.slug, name: `${c.name}: ${child.name}` })),
]);
