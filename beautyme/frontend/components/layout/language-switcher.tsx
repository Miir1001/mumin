"use client";

import { ChevronDown, Globe } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";

export const LANGUAGES: Record<Locale, string> = { uz: "Oʻzbekcha", ru: "Русский", en: "English" };

export function LanguageSwitcher() {
  const t = useTranslations("nav");
  const locale = useLocale();
  const pathname = usePathname();
  const router = useRouter();
  return (
    <label className="relative inline-flex min-h-11 items-center rounded-control text-sm font-medium focus-within:outline-2 focus-within:outline-ink hover:bg-surface">
      <span className="sr-only">{t("language")}</span>
      <Globe aria-hidden className="pointer-events-none absolute left-3 size-4 max-[359px]:hidden" />
      <select
        value={locale}
        onChange={(e) =>
          // Read the query at click time so search filters survive the switch.
          router.replace(`${pathname}${window.location.search}`, { locale: e.target.value as Locale, scroll: false })
        }
        className="min-h-11 [field-sizing:content] appearance-none bg-transparent pr-8 pl-9 max-[359px]:pl-2 outline-none"
      >
        {Object.entries(LANGUAGES).map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
      </select>
      <ChevronDown aria-hidden className="pointer-events-none absolute right-3 size-3.5" />
    </label>
  );
}
