import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CategoryStrip } from "@/components/discovery/category-strip";
import { ResultsLayout } from "@/components/discovery/results-layout";
import { SearchForm } from "@/components/discovery/search-form";
import { parseFilters } from "@/lib/filters";
import { getPlace, getPlaceOptions } from "@/lib/server-place";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/explore">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "explore" });
  const { city } = await getPlace(locale as Locale);
  return { title: t("title", { city: city.name }), description: t("body"), alternates: pageLinks(locale, "/explore") };
}

export default async function ExplorePage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const filters = parseFilters(await searchParams);
  const [t, options] = await Promise.all([getTranslations("explore"), getPlaceOptions(locale, filters.district)]);
  const current = options.categories.find((c) => c.slug === filters.category);
  return (
    <div className="shell py-10 lg:py-14">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{current ? t("titleCategory", { category: current.name, city: options.city.name }) : t("title", { city: options.city.name })}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{t("body")}</p>
      <div className="mt-8"><SearchForm city={options.city} initial={{ district: filters.district }} /></div>
      <CategoryStrip categories={options.categories} filters={filters} />
      <ResultsLayout path="/explore" filters={filters} options={options} />
    </div>
  );
}
