"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { BusinessCard, BusinessCardSkeleton } from "@/components/business/business-card";
import { useOrigin } from "@/components/home/origin-provider";
import { useDiscovery } from "@/components/home/use-discovery";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { SelectField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { CATEGORY_IDS } from "@/lib/categories";
import { DISTRICTS } from "@/lib/locations";
import { findBusinesses, type SortKey } from "@/lib/search";
import { useNow } from "@/lib/use-now";
import type { Business, DistrictId } from "@/types/business";

const PAGE = 8;
const grid = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4";

export function Results({ businesses }: { businesses: Business[] }) {
  const t = useTranslations();
  const { filters, update } = useDiscovery();
  const { origin, status } = useOrigin();
  const now = useNow();
  const [expanded, setExpanded] = useState(false);

  const describe = (b: Business) =>
    [b.name, b.category, t(`categories.${b.category}`), t(`districts.${b.district}`),
      ...b.services.flatMap((s) => [s.id, t(`services.${s.id}`)])].join(" ");
  const matches = findBusinesses(businesses, filters, origin, now, describe);
  const visible = expanded ? matches : matches.slice(0, PAGE);
  const filtered = Boolean(filters.query || filters.category || filters.district || filters.openNow);
  const clear = () => update({ query: "", category: null, district: null, openNow: false });

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-x-8 gap-y-5">
        <div>
          <h2 id="results-title" className="text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] sm:text-4xl">
            {filters.district
              ? t("results.titleDistrict", { district: t(`districts.${filters.district}`) })
              : t("results.title")}
          </h2>
          <p className="mt-2 text-muted">{t(status === "located" ? "results.fromYou" : "results.fromCentre")}</p>
        </div>
        <div className="grid w-full grid-cols-2 gap-3 sm:w-auto sm:grid-cols-[13rem_12rem]">
          <SelectField label={t("results.district")} value={filters.district ?? ""} onChange={(e) => update({ district: (e.target.value || null) as DistrictId | null })}>
            <option value="">{t("search.allDistricts")}</option>
            {DISTRICTS.map((id) => <option key={id} value={id}>{t(`districts.${id}`)}</option>)}
          </SelectField>
          <SelectField label={t("results.sort")} value={filters.sort} onChange={(e) => update({ sort: e.target.value as SortKey })}>
            {(["nearest", "rating", "price"] as const).map((key) => <option key={key} value={key}>{t(`results.${key}`)}</option>)}
          </SelectField>
        </div>
      </div>

      <div role="group" aria-label={t("results.filters")} className="scroll-strip -mx-4 flex gap-2 px-4 py-1 sm:mx-0 sm:flex-wrap sm:px-0">
        <Chip selected={filters.openNow} onClick={() => update({ openNow: !filters.openNow })}>{t("results.openNow")}</Chip>
        <span aria-hidden className="mx-1 w-px shrink-0 bg-line" />
        <Chip selected={!filters.category} onClick={() => update({ category: null })}>{t("results.all")}</Chip>
        {CATEGORY_IDS.map((id) => (
          <Chip key={id} selected={filters.category === id} onClick={() => update({ category: filters.category === id ? null : id })}>
            {t(`categories.${id}`)}
          </Chip>
        ))}
      </div>

      <div className="mt-5 mb-6 flex min-h-10 flex-wrap items-center gap-x-4 gap-y-2">
        <p role="status" className="text-sm text-muted">
          {filters.query
            ? t("results.countQuery", { count: matches.length, query: filters.query })
            : t("results.count", { count: matches.length })}
        </p>
        {filters.query && (
          <button type="button" onClick={() => update({ query: "" })} aria-label={t("results.clearSearch", { query: filters.query })} className="inline-flex min-h-10 items-center gap-1.5 rounded-full bg-accent-soft px-3.5 text-sm font-medium text-accent-deep">
            {filters.query}<X aria-hidden className="size-4" />
          </button>
        )}
        {filtered && (
          <button type="button" onClick={clear} className="min-h-10 text-sm font-medium underline underline-offset-4">{t("results.clear")}</button>
        )}
      </div>

      {matches.length === 0 ? (
        <StateMessage kind="empty" title={t("results.emptyTitle")} body={t("results.emptyBody")} action={<Button variant="secondary" onClick={clear}>{t("results.clear")}</Button>} />
      ) : (
        <ul className={grid}>
          {visible.map((b) => <li key={b.id}><BusinessCard business={b} /></li>)}
        </ul>
      )}
      {matches.length > PAGE && (
        <div className="mt-10 flex justify-center">
          <Button variant="secondary" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
            {expanded ? t("results.showLess") : t("results.showAll", { count: matches.length })}
          </Button>
        </div>
      )}
    </>
  );
}

export function ResultsSkeleton() {
  const t = useTranslations("results");
  return (
    <div role="status">
      <h2 id="results-title" className="mb-8 text-[1.75rem] leading-tight font-semibold tracking-[-0.02em] sm:text-4xl">{t("title")}</h2>
      <span className="sr-only">{t("loading")}</span>
      <div className={grid}>{Array.from({ length: PAGE }, (_, i) => <BusinessCardSkeleton key={i} />)}</div>
    </div>
  );
}
