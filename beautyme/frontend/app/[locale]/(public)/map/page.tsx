import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { MapExplorer } from "@/components/map/map-explorer";
import { parseFilters } from "@/lib/filters";
import { getPlace, getPlaceOptions } from "@/lib/server-place";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/map">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "map" });
  const { city } = await getPlace(locale as Locale);
  return { title: t("title", { city: city.name }), alternates: pageLinks(locale, "/map") };
}

export default async function MapPage({ params, searchParams }: Props) {
  // Reading the query keeps this page dynamic, so filters apply on first paint.
  const { district } = parseFilters(await searchParams);
  const [t, options] = await Promise.all([getTranslations("map"), getPlaceOptions((await params).locale as Locale, district)]);
  return (
    <main id="main" className="h-[calc(100dvh-4.5rem-1px)] min-h-96">
      <h1 className="sr-only">{t("title", { city: options.city.name })}</h1>
      <MapExplorer options={options} />
    </main>
  );
}
