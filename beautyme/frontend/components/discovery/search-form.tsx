"use client";

import { ChevronDown, LoaderCircle, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useTransition, type FormEvent } from "react";
import { useOrigin } from "@/components/discovery/origin-provider";
import { LocateButton, LocateProblem } from "@/components/discovery/locate-button";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";
import { filterHref, type Filters } from "@/lib/filters";
import type { City } from "@/types/business";

const SUGGESTIONS = ["haircut", "manicure", "makeup", "massage", "facial", "beard"] as const;

/** Starts a new search. Filters from a previous one are dropped on purpose. */
export function SearchForm({ city, initial = {}, autoFocus }: { city: City; initial?: Filters; autoFocus?: boolean }) {
  const t = useTranslations("search");
  const router = useRouter();
  const { cities, chooseCity } = useOrigin();
  const others = cities.filter((c) => c.slug !== city.slug);
  const [pending, start] = useTransition();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const href = filterHref("/search", { q: String(data.get("q")).trim(), district: String(data.get("district")) });
    start(() => router.push(href));
  };

  return (
    <div>
      <form
        key={`${initial.q}|${initial.district}|${city.slug}`}
        role="search"
        aria-label={t("label")}
        onSubmit={submit}
        className="grid gap-px overflow-hidden rounded-card border border-line bg-line shadow-float lg:grid-cols-[1.2fr_1fr_auto]"
      >
        <label className="grid cursor-text gap-0.5 bg-canvas px-5 py-3.5 focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
          <span className="text-sm font-medium">{t("what")}</span>
          <input
            name="q"
            autoFocus={autoFocus}
            type="search"
            maxLength={120}
            list="service-suggestions"
            defaultValue={initial.q}
            placeholder={t("whatPlaceholder")}
            autoComplete="off"
            enterKeyHint="search"
            className="min-h-7 w-full bg-transparent text-base outline-none placeholder:text-muted"
          />
          <datalist id="service-suggestions">
            {SUGGESTIONS.map((id) => <option key={id} value={t(`suggestions.${id}`)} />)}
          </datalist>
        </label>
        <div className="flex items-center gap-2 bg-canvas pr-3 focus-within:shadow-[inset_0_-2px_0_var(--color-ink)]">
          <label className="relative grid min-w-0 flex-1 gap-0.5 py-3.5 pl-5">
            <span className="text-sm font-medium">{t("where")}</span>
            <select
              name="district"
              defaultValue={initial.district ?? ""}
              onChange={(e) => {
                const other = others.find((c) => `city:${c.slug}` === e.target.value);
                if (other) chooseCity(other.slug);
              }}
              className="min-h-7 w-full appearance-none truncate bg-transparent pr-6 text-base outline-none"
            >
              <option value="">{t("allDistricts", { city: city.name })}</option>
              {city.districts.map((d) => <option key={d.slug} value={d.slug}>{d.name}</option>)}
              {others.length > 0 && <optgroup label={t("otherCities")}>{others.map((c) => <option key={c.slug} value={`city:${c.slug}`}>{c.name}</option>)}</optgroup>}
            </select>
            <ChevronDown aria-hidden className="pointer-events-none absolute right-1 bottom-5 size-4" />
          </label>
          <LocateButton />
        </div>
        <div className="grid bg-canvas p-3">
          <Button type="submit" size="lg" aria-busy={pending}>
            {pending ? <LoaderCircle aria-hidden className="size-4.5 animate-spin" /> : <Search aria-hidden className="size-4.5" />}
            {t("submit")}
          </Button>
        </div>
      </form>
      <LocateProblem className="mt-3" />
    </div>
  );
}
