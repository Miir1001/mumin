"use client";

import { ChevronDown, LoaderCircle, LocateFixed, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { FormEvent } from "react";
import { useOrigin } from "@/components/home/origin-provider";
import { scrollToResults, useDiscovery } from "@/components/home/use-discovery";
import { Button } from "@/components/ui/button";
import { DISTRICTS } from "@/lib/locations";
import type { DistrictId } from "@/types/business";

const SUGGESTIONS = ["haircut", "manicure", "eveningMakeup", "massage", "facial", "beardTrim"] as const;

type Values = { query: string; district: DistrictId | null };

export function SearchFormFields({ initial, onSearch }: { initial?: Values; onSearch?: (values: Values) => void }) {
  const t = useTranslations();
  const { status, locate } = useOrigin();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    onSearch?.({
      query: String(data.get("q") ?? "").trim(),
      district: (String(data.get("district") ?? "") || null) as DistrictId | null,
    });
  };

  const note = status === "denied" || status === "unavailable" || status === "outside" ? t(`search.${status}`) : "";

  return (
    <div>
      <form
        role="search"
        aria-label={t("search.label")}
        onSubmit={submit}
        className="grid gap-px overflow-hidden rounded-card border border-line bg-line shadow-float lg:grid-cols-[1.2fr_1fr_auto]"
      >
        <label className="grid cursor-text gap-0.5 bg-canvas px-5 py-3.5 focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
          <span className="text-sm font-medium">{t("search.what")}</span>
          <input
            name="q"
            type="search"
            list="service-suggestions"
            defaultValue={initial?.query}
            placeholder={t("search.whatPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-7 w-full bg-transparent text-base outline-none placeholder:text-muted"
          />
          <datalist id="service-suggestions">
            {SUGGESTIONS.map((id) => <option key={id} value={t(`services.${id}`)} />)}
          </datalist>
        </label>
        <div className="flex items-center gap-2 bg-canvas pr-3 focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
          <label className="relative grid min-w-0 flex-1 gap-0.5 py-3.5 pl-5">
            <span className="text-sm font-medium">{t("search.where")}</span>
            <select
              name="district"
              defaultValue={initial?.district ?? ""}
              className="min-h-7 w-full appearance-none truncate bg-transparent pr-6 text-base outline-none"
            >
              <option value="">{t("search.allDistricts")}</option>
              {DISTRICTS.map((id) => <option key={id} value={id}>{t(`districts.${id}`)}</option>)}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-1 bottom-5 size-4" />
          </label>
          <button
            type="button"
            onClick={locate}
            disabled={status === "locating"}
            className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium text-accent-deep hover:bg-accent-soft"
          >
            {status === "locating"
              ? <LoaderCircle aria-hidden className="size-4 animate-spin" />
              : <LocateFixed aria-hidden className="size-4" />}
            <span aria-live="polite">
              {t(status === "locating" ? "search.locating" : status === "located" ? "search.located" : "search.locate")}
            </span>
          </button>
        </div>
        <div className="grid bg-canvas p-3">
          <Button type="submit" size="lg"><Search aria-hidden className="size-4.5" />{t("search.submit")}</Button>
        </div>
      </form>
      <p role="status" className="mt-3 text-sm text-warning-deep empty:mt-0">{note}</p>
    </div>
  );
}

export function SearchForm() {
  const { filters, update } = useDiscovery();
  return (
    <SearchFormFields
      key={`${filters.query}|${filters.district}`}
      initial={filters}
      onSearch={(values) => {
        // A new search starts clean; stale category filters hide good matches.
        update({ ...values, category: null, openNow: false });
        scrollToResults();
      }}
    />
  );
}
