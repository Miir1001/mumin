import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { MapExplorer } from "@/components/map/map-explorer";
import { getFilterOptions } from "@/lib/filter-options";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/map">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "map" });
  return { title: t("title"), alternates: pageLinks(locale, "/map") };
}

export default async function MapPage({ params, searchParams }: Props) {
  // Reading the query keeps this page dynamic, so filters apply on first paint.
  await searchParams;
  const [t, options] = await Promise.all([getTranslations("map"), getFilterOptions((await params).locale as Locale)]);
  return (
    <main id="main" className="h-[calc(100dvh-4.5rem-1px)] min-h-96">
      <h1 className="sr-only">{t("title")}</h1>
      <MapExplorer options={options} />
    </main>
  );
}
