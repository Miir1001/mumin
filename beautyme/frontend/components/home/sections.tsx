import { getLocale, getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { BusinessCard, BusinessCardSkeleton } from "@/components/business/business-card";
import { LocateButton } from "@/components/discovery/locate-button";
import { RetryButton } from "@/components/discovery/retry-button";
import { SampleNotice } from "@/components/discovery/sample-notice";
import { Featured, NailStudios, Rankings, RecentlyAdded } from "@/components/home/collections";
import { buttonClasses } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { searchBusinesses } from "@/lib/api";
import { toApiParams } from "@/lib/filters";
import { getOrigin } from "@/lib/server-origin";
import type { Category } from "@/types/business";

const grid = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4";

export async function HomeSections({ categories }: { categories: Category[] }) {
  const [t, locale, origin] = await Promise.all([getTranslations(), getLocale(), getOrigin()]);
  const list = async (params: Record<string, string>) =>
    (await searchBusinesses({ ...toApiParams({}, origin), ...params }, locale)).results;
  // The rankings are tied to three launch categories; hide one if it is retired.
  const top = (category: string, sort: string) =>
    categories.some((c) => c.slug === category) ? list({ category, sort, page_size: "4" }) : Promise.resolve([]);

  const data = await Promise.all([
    list({ sort: "nearest", page_size: "8" }),
    list({ sponsored: "true", page_size: "3" }),
    top("hair", "reviews"),
    top("barber", "rating"),
    top("nails", "reviews"),
    list({ sort: "newest", page_size: "6" }),
  ]).catch((error: unknown) => {
    console.error("Homepage listings failed", error);
    return null;
  });
  if (!data) {
    return <StateMessage headingLevel="h2" kind="error" title={t("results.errorTitle")} body={t("results.errorBody")} action={<RetryButton />} />;
  }
  const [nearby, sponsored, salons, barbers, nails, recent] = data;

  return (
    <>
      <div className="shell pt-8"><SampleNotice businesses={nearby} /></div>
      <section aria-labelledby="nearby-title" className="shell pt-12 pb-16 lg:pt-16 lg:pb-24">
        <SectionHeader
          id="nearby-title"
          title={t("nearby.title")}
          body={t(origin ? "results.fromYou" : "results.fromCentre")}
          action={<div className="flex flex-wrap items-center gap-2"><LocateButton className="-ml-2.5" /><Link href="/explore?sort=nearest" className={buttonClasses("secondary")}>{t("results.seeAll")}</Link></div>}
        />
        {nearby.length === 0
          ? <StateMessage kind="empty" title={t("nearby.emptyTitle")} body={t("nearby.emptyBody")} />
          : <ul className={grid}>{nearby.map((b) => <li key={b.slug}><BusinessCard business={b} /></li>)}</ul>}
      </section>
      <Featured businesses={sponsored} />
      <Rankings salons={salons} barbers={barbers} />
      <NailStudios businesses={nails} />
      <RecentlyAdded businesses={recent} />
    </>
  );
}

export function HomeSectionsSkeleton() {
  const t = useTranslations("results");
  return (
    <div role="status" className="shell py-20">
      <span className="sr-only">{t("loading")}</span>
      <div className={grid}>{Array.from({ length: 8 }, (_, i) => <BusinessCardSkeleton key={i} />)}</div>
    </div>
  );
}
