"use client";

import { useSearchParams } from "next/navigation";
import { useFilterTransition } from "@/components/discovery/filter-transition";
import { usePathname, useRouter } from "@/i18n/navigation";
import { filterHref, parseFilters, type Filters } from "@/lib/filters";

/** Filters live in the URL, so results can be shared and Back works. */
export function useFilters() {
  const pathname = usePathname();
  const router = useRouter();
  const filters = parseFilters(useSearchParams() as unknown as URLSearchParams);
  const [, start] = useFilterTransition();

  const go = (next: Filters) => start(() => router.push(filterHref(pathname, next), { scroll: false }));
  return {
    filters,
    /** Merges changes and returns to the first page. */
    update: (changes: Partial<Filters>) => go({ ...filters, page: undefined, ...changes }),
    /** Keeps the search text and sort order. */
    clear: () => go({ q: filters.q, sort: filters.sort }),
  };
}
