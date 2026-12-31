import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ResultsLayout } from "@/components/discovery/results-layout";
import { SearchForm } from "@/components/discovery/search-form";
import { parseFilters } from "@/lib/filters";
import { getPlaceOptions } from "@/lib/server-place";

type Props = PageProps<"/[locale]/search">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "searchPage" });
  return { title: t("title"), robots: { index: false } };
}

export default async function SearchPage({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const filters = parseFilters(await searchParams);
  const [t, options] = await Promise.all([getTranslations("searchPage"), getPlaceOptions(locale, filters.district)]);
  return (
    <>
      <div className="bg-surface">
        <div className="shell py-10">
          <h1 className="mb-6 text-3xl font-semibold tracking-[-0.025em] break-words sm:text-4xl">
            {filters.q ? t("titleQuery", { query: filters.q }) : t("title")}
          </h1>
          <SearchForm city={options.city} initial={filters} autoFocus={!filters.q} />
          <p className="mt-4 text-sm text-muted">{t("hint")}</p>
        </div>
      </div>
      <div className="shell py-10 lg:py-14"><ResultsLayout path="/search" filters={filters} options={options} /></div>
    </>
  );
}
