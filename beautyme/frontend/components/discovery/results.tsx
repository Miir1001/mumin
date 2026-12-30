import { ChevronLeft, ChevronRight, Map as MapIcon } from "lucide-react";
import { getLocale, getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { BusinessCard, BusinessCardSkeleton } from "@/components/business/business-card";
import { FilterButton } from "@/components/discovery/filter-button";
import { MorePlaces } from "@/components/discovery/more-places";
import type { PlaceOptions } from "@/components/discovery/filter-panel";
import { RetryButton } from "@/components/discovery/retry-button";
import { SampleNotice } from "@/components/discovery/sample-notice";
import { SortSelect } from "@/components/discovery/sort-select";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { searchBusinesses, type Interpreted } from "@/lib/api";
import { filterHref, toApiParams, type Filters, type SortKey } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import { originIn } from "@/lib/locations";
import { getPlace } from "@/lib/server-place";

const grid = "grid gap-x-6 gap-y-10 sm:grid-cols-2 xl:grid-cols-3";

/** One page of server-rendered results for Explore and Search. */
export async function Results({ path, filters, options }: { path: string; filters: Filters; options: PlaceOptions }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const { origin } = await getPlace(locale);
  const data = await searchBusinesses({ ...toApiParams(filters, origin, options.city.slug), page_size: "48" }, locale).catch((error: unknown) => {
    console.error("Search failed", error);
    return null;
  });
  if (!data) {
    return <StateMessage kind="error" title={t("results.errorTitle")} body={t("results.errorBody")} action={<RetryButton />} />;
  }
  // The phrase may name another city.
  const city = options.cities.find((c) => c.slug === data.interpreted.city) ?? options.city;
  const wanted = options.categories.find((c) => c.slug === filters.category)?.name ?? filters.q ?? t("morePlaces.anything");
  const district = city.districts.find((d) => d.slug === (filters.district || data.interpreted.district))?.name;
  const outside = [wanted, district, city.name, "Uzbekistan"].filter(Boolean).join(", ");
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p role="status" className="text-lg font-semibold">{t("results.count", { count: data.count })}</p>
          <p className="text-sm text-muted">{originIn(origin, city) ? t("results.fromYou") : t("results.fromCentre", { city: city.name })}</p>
          <Understood interpreted={data.interpreted} filters={filters} options={options} />
        </div>
        <div className="flex w-full flex-wrap items-end gap-3 sm:w-auto">
          <FilterButton {...options} className="lg:hidden" />
          <Link href={filterHref("/map", { ...filters, page: undefined })} className={buttonClasses("secondary")}><MapIcon aria-hidden className="size-4" />{t("nav.map")}</Link>
          <div className="min-w-44 flex-1"><SortSelect applied={data.interpreted.sort as SortKey} /></div>
        </div>
      </div>
      <div className="mb-6"><SampleNotice businesses={data.results} /></div>
      {data.count === 0 ? (
        <StateMessage kind="empty" title={t("results.emptyTitle")} body={t("results.emptyBody")} action={<Link href="/explore" className={buttonClasses("secondary")}>{t("results.seeAll")}</Link>} />
      ) : (
        <ul className={grid}>{data.results.map((b) => <li key={b.slug}><BusinessCard business={b} /></li>)}</ul>
      )}
      {data.pageCount > 1 && (
        <nav aria-label={t("results.pages")} className="mt-12 flex items-center justify-center gap-4">
          {data.page > 1 && (
            <Link href={filterHref(path, { ...filters, page: data.page > 2 ? String(data.page - 1) : undefined })} rel="prev" className={buttonClasses("secondary")}>
              <ChevronLeft aria-hidden className="size-4" />{t("results.previous")}
            </Link>
          )}
          <span className="text-sm text-muted tabular-nums">{t("results.page", { page: data.page, total: data.pageCount })}</span>
          {data.page < data.pageCount && (
            <Link href={filterHref(path, { ...filters, page: String(data.page + 1) })} rel="next" className={buttonClasses("secondary")}>
              {t("results.next")}<ChevronRight aria-hidden className="size-4" />
            </Link>
          )}
        </nav>
      )}
      <MorePlaces query={outside} city={city.name} />
    </div>
  );
}

/** Tells the visitor which parts of their phrase became filters. */
async function Understood({ interpreted, filters, options }: { interpreted: Interpreted; filters: Filters; options: PlaceOptions }) {
  if (!filters.q) return null;
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const city = options.cities.find((c) => c.slug === interpreted.city);
  const parts = [
    city && city.slug !== options.city.slug && city.name,
    interpreted.district && !filters.district && city?.districts.find((d) => d.slug === interpreted.district)?.name,
    interpreted.max_price && !filters.price && t("filters.priceUpTo", { max: formatNumber(interpreted.max_price, locale) }),
    interpreted.open && !filters.open && t(interpreted.open === "now" ? "filters.openNow" : "filters.openToday"),
  ].filter(Boolean);
  if (parts.length === 0) return null;
  return <p className="mt-1 text-sm">{t("results.understood")} <strong className="font-medium">{parts.join(" · ")}</strong></p>;
}

export function ResultsSkeleton() {
  const t = useTranslations("results");
  return (
    <div role="status">
      <span className="sr-only">{t("loading")}</span>
      <div aria-hidden className="mb-8 h-14 w-52 animate-pulse rounded-xl bg-surface" />
      <div className={grid}>{Array.from({ length: 6 }, (_, i) => <BusinessCardSkeleton key={i} />)}</div>
    </div>
  );
}
