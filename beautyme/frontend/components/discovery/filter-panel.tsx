"use client";

import { useLocale, useTranslations } from "next-intl";
import { DistrictOptions } from "@/components/discovery/district-options";
import { useOrigin } from "@/components/discovery/origin-provider";
import { useFilters } from "@/components/discovery/use-filters";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SelectField } from "@/components/ui/field";
import { formatDecimal, formatNumber } from "@/lib/format";
import { activeFilterCount, OPEN_MODES, PRICE_RANGES, RADII, RATINGS, type Filters } from "@/lib/filters";
import type { Category, City, District } from "@/types/business";

export type FilterOptions = { categories: Category[]; districts: District[] };
/** The choices in one city: `districts` are its own. */
export type PlaceOptions = FilterOptions & { city: City; cities: City[] };

/** Every change applies at once. Used in the sidebar, the dialog and the map. */
export function FilterPanel({ categories, districts, city }: PlaceOptions) {
  const t = useTranslations("filters");
  const common = useTranslations("common");
  const locale = useLocale();
  const { filters, update, clear } = useFilters();
  const { cities, chooseCity } = useOrigin();

  const priceLabel = (range: string) => {
    const [min, max] = range.split("-").map((n) => (n ? formatNumber(Number(n), locale) : ""));
    if (!min) return t("priceUpTo", { max });
    if (!max) return t("priceFrom", { min });
    return t("priceBetween", { min, max });
  };
  const select = <K extends keyof Filters>(key: K) => ({
    value: filters[key] ?? "",
    onChange: (e: { target: { value: string } }) => update({ [key]: e.target.value || undefined }),
  });

  return (
    <div className="grid gap-5">
      <SelectField label={t("category")} {...select("category")}>
        <option value="">{t("anyCategory")}</option>
        {categories.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </SelectField>
      {cities.length > 1 && (
        <SelectField label={t("city")} value={city.slug} onChange={(e) => chooseCity(e.target.value)}>
          {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
        </SelectField>
      )}
      <SelectField label={t("district")} {...select("district")}>
        <option value="">{t("anyDistrict")}</option>
        <DistrictOptions districts={districts} />
      </SelectField>
      <SelectField label={t("distance")} {...select("radius")}>
        <option value="">{t("anyDistance")}</option>
        {RADII.map((km) => <option key={km} value={km}>{t("within", { distance: common("km", { value: km }) })}</option>)}
      </SelectField>
      <SelectField label={t("price")} {...select("price")}>
        <option value="">{t("anyPrice")}</option>
        {PRICE_RANGES.map((range) => <option key={range} value={range}>{priceLabel(range)}</option>)}
      </SelectField>
      <SelectField label={t("rating")} {...select("min_rating")}>
        <option value="">{t("anyRating")}</option>
        {RATINGS.map((r) => <option key={r} value={r}>{t("ratingFrom", { rating: formatDecimal(Number(r), locale) })}</option>)}
      </SelectField>
      <div role="group" aria-label={t("more")} className="flex flex-wrap gap-2">
        {OPEN_MODES.map((mode) => (
          <Chip key={mode} selected={filters.open === mode} onClick={() => update({ open: filters.open === mode ? undefined : mode })}>
            {t(mode === "now" ? "openNow" : "openToday")}
          </Chip>
        ))}
        <Chip selected={Boolean(filters.verified)} onClick={() => update({ verified: filters.verified ? undefined : "true" })}>{t("verified")}</Chip>
      </div>
      {activeFilterCount(filters) > 0 && <Button variant="secondary" onClick={clear}>{t("clear")}</Button>}
    </div>
  );
}
