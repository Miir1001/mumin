"use client";

import { ChevronDown, MapPin } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOrigin } from "@/components/discovery/origin-provider";
import { cx } from "@/lib/cx";

/** Chooses the city that lists, maps and distances are about. */
export function CitySwitcher({ className }: { className?: string }) {
  const t = useTranslations("nav");
  const { city, cities, chooseCity } = useOrigin();
  if (cities.length < 2) return null;
  return (
    <label className={cx("relative min-h-11 items-center rounded-control text-sm font-medium focus-within:outline-2 focus-within:outline-ink hover:bg-surface", className)}>
      <span className="sr-only">{t("city")}</span>
      <MapPin aria-hidden className="pointer-events-none absolute left-3 size-4 lg:max-xl:hidden" />
      <select value={city} onChange={(e) => chooseCity(e.target.value)} className="min-h-11 w-full [field-sizing:content] appearance-none bg-transparent pr-8 pl-9 lg:max-xl:pl-2 outline-none">
        {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-3.5" />
    </label>
  );
}
