import { useLocale, useTranslations } from "next-intl";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { SearchForm } from "@/components/discovery/search-form";
import { CategoryArcade } from "@/components/home/category-arcade";
import type { Homepage } from "@/types/admin";

export function Hero({ categories, districts, homepage }: FilterOptions & { homepage?: Homepage }) {
  const t = useTranslations("hero");
  const locale = useLocale();
  return (
    <section className="overflow-hidden bg-surface">
      <div className="shell pt-10 sm:pt-14 lg:pt-16">
        <div className="grid items-end gap-x-12 gap-y-4 lg:grid-cols-[1fr_22rem]">
          <h1 className="max-w-[22ch] text-[clamp(2.375rem,5vw,4.25rem)] leading-[1.04] font-semibold tracking-[-0.035em]">{homepage?.hero_title[locale] || t("title")}</h1>
          <p className="max-w-md text-lg text-muted lg:pb-2 lg:text-xl">{homepage?.hero_subtitle[locale] || t("subtitle")}</p>
        </div>
        <div className="mt-8 lg:mt-10"><SearchForm districts={districts} /></div>
      </div>
      <CategoryArcade categories={categories} />
    </section>
  );
}
