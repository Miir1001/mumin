import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CategoryStrip } from "@/components/discovery/category-strip";
import { ResultsLayout } from "@/components/discovery/results-layout";
import { getFilterOptions } from "@/lib/filter-options";
import { parseFilters } from "@/lib/filters";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/explore">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "explore" });
  return { title: t("title"), description: t("body"), alternates: pageLinks(locale, "/explore") };
}

export default async function ExplorePage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const filters = parseFilters(await searchParams);
  const [t, options] = await Promise.all([getTranslations("explore"), getFilterOptions(locale)]);
  const current = options.categories.find((c) => c.slug === filters.category);
  return (
    <div className="shell py-10 lg:py-14">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{current ? t("titleCategory", { category: current.name }) : t("title")}</h1>
      <p className="mt-3 max-w-xl text-lg text-muted">{t("body")}</p>
      <CategoryStrip categories={options.categories} filters={filters} />
      <ResultsLayout path="/explore" filters={filters} options={options} />
    </div>
  );
}
