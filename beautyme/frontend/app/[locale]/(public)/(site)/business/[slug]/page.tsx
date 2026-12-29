import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { cache } from "react";
import { BusinessCard } from "@/components/business/business-card";
import { BusinessProfile } from "@/components/profile/business-profile";
import { getBusiness, searchBusinesses } from "@/lib/api";
import { ProfileView } from "@/components/business/tracking";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/business/[slug]">;

const load = cache(getBusiness);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, slug } = await params;
  const business = await load(slug, locale as Locale);
  if (!business) return {};
  const t = await getTranslations({ locale: locale as Locale, namespace: "profile" });
  const description = business.description.slice(0, 160)
    || t("metaDescription", { category: business.categoryName, district: business.districtName });
  return {
    title: business.name,
    description,
    alternates: pageLinks(locale, `/business/${slug}`),
    openGraph: { title: business.name, description, images: business.coverUrl ? [business.coverUrl] : undefined },
    // Fictional development records must never reach a search engine.
    robots: business.isSample ? { index: false } : undefined,
  };
}

export default async function BusinessPage({ params }: Props) {
  const { locale, slug } = await params;
  const [t, business] = await Promise.all([getTranslations("profile"), load(slug, locale as Locale)]);
  if (!business) notFound();
  const { lat, lng } = business.location;
  const similar = await searchBusinesses(
    { category: business.category, lat: String(lat), lng: String(lng), sort: "nearest", page_size: "5" }, locale as Locale,
  ).then((found) => found.results.filter((b) => b.slug !== slug).slice(0, 4), () => []);
  return (
    <div className="shell py-6 lg:py-10">
      <ProfileView slug={slug} />
      <BusinessProfile business={business} />
      {similar.length > 0 && (
        <section className="mt-16 border-t border-line pt-12">
          <h2 className="mb-6 text-2xl font-semibold tracking-[-0.02em]">{t("similar")}</h2>
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {similar.map((b) => <li key={b.slug}><BusinessCard business={b} /></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
