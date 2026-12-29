import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { Suspense } from "react";
import { Hero } from "@/components/home/hero";
import { HomeSections, HomeSectionsSkeleton } from "@/components/home/sections";
import { getSite } from "@/lib/api";
import { getFilterOptions } from "@/lib/filter-options";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  return { alternates: pageLinks((await params).locale, "") };
}

export default async function HomePage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [options, site] = await Promise.all([getFilterOptions(locale), getSite()]);
  return (
    <>
      <Hero {...options} homepage={site?.homepage} />
      <Suspense fallback={<HomeSectionsSkeleton />}><HomeSections categories={options.categories} homepage={site?.homepage} /></Suspense>
    </>
  );
}
