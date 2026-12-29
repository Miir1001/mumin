import type { Metadata } from "next";
import { Info } from "lucide-react";
import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { Featured, NailStudios, Rankings, RecentlyAdded } from "@/components/home/collections";
import { Hero } from "@/components/home/hero";
import { Partner } from "@/components/home/partner";
import { Results, ResultsSkeleton } from "@/components/home/results";
import { SAMPLE_BUSINESSES } from "@/lib/sample-data";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  return {
    alternates: {
      canonical: locale === "uz" ? "/" : `/${locale}`,
      languages: { uz: "/", ru: "/ru", en: "/en", "x-default": "/" },
    },
  };
}

export default async function HomePage({ params }: PageProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations();
  return (
    <>
      <Hero />
      <p className="border-y border-line bg-accent-soft">
        <span className="shell flex items-start gap-2.5 py-3 text-sm text-accent-deep">
          <Info aria-hidden className="mt-0.5 size-4 shrink-0" />{t("sampleNotice")}
        </span>
      </p>
      <section id="results" aria-labelledby="results-title" className="shell py-16 lg:py-24">
        <Suspense fallback={<ResultsSkeleton />}><Results businesses={SAMPLE_BUSINESSES} /></Suspense>
      </section>
      <Featured businesses={SAMPLE_BUSINESSES} />
      <Rankings businesses={SAMPLE_BUSINESSES} />
      <NailStudios businesses={SAMPLE_BUSINESSES} />
      <RecentlyAdded businesses={SAMPLE_BUSINESSES} />
      <Partner />
    </>
  );
}
