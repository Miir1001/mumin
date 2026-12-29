import { Suspense } from "react";
import { FilterPanel, type FilterOptions } from "@/components/discovery/filter-panel";
import { DimWhilePending, FilterTransition } from "@/components/discovery/filter-transition";
import { Results, ResultsSkeleton } from "@/components/discovery/results";
import { getTranslations } from "next-intl/server";
import type { Filters } from "@/lib/filters";

/**
 * Filter sidebar beside the results. The results stay mounted while filters
 * change, so an open filter dialog and keyboard focus survive.
 */
export async function ResultsLayout({ path, filters, options }: { path: string; filters: Filters; options: FilterOptions }) {
  const t = await getTranslations("filters");
  return (
    <FilterTransition>
    <div className="grid gap-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
      <aside aria-labelledby="filters-title" className="hidden self-start lg:sticky lg:top-24 lg:block">
        <h2 id="filters-title" className="mb-4 text-lg font-semibold">{t("title")}</h2>
        <FilterPanel {...options} />
      </aside>
      <Suspense fallback={<ResultsSkeleton />}>
        <DimWhilePending><Results {...{ path, filters, options }} /></DimWhilePending>
      </Suspense>
    </div>
    </FilterTransition>
  );
}
