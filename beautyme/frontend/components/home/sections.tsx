import { getLocale, getTranslations } from "next-intl/server";
import { useTranslations } from "next-intl";
import { Fragment, type ReactNode } from "react";
import { BusinessCard, BusinessCardSkeleton } from "@/components/business/business-card";
import { LocateButton } from "@/components/discovery/locate-button";
import { RetryButton } from "@/components/discovery/retry-button";
import { SampleNotice } from "@/components/discovery/sample-notice";
import { Banners } from "@/components/home/banners";
import { Featured, NailStudios, Rankings, RecentlyAdded } from "@/components/home/collections";
import { Partner } from "@/components/home/partner";
import { buttonClasses } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getBusiness, searchBusinesses } from "@/lib/api";
import { toApiParams } from "@/lib/filters";
import { originIn } from "@/lib/locations";
import { getPlace } from "@/lib/server-place";
import type { Homepage, SectionKey } from "@/types/admin";
import type { Business, Category } from "@/types/business";

const grid = "grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4";

/** Used until the Super Admin saves another order. */
const ORDER: SectionKey[] = ["banners", "nearby", "picks", "featured", "rankings", "nails", "recent", "partner"];
const NEEDS_LISTINGS: SectionKey[] = ["nearby", "picks", "featured", "rankings", "nails", "recent"];

export async function HomeSections({ categories, homepage }: { categories: Category[]; homepage?: Homepage }) {
  const [t, locale] = await Promise.all([getTranslations(), getLocale()]);
  const { city, origin: shared } = await getPlace(locale);
  const origin = originIn(shared, city);
  const order = homepage ? homepage.sections.filter((s) => s.is_visible).map((s) => s.key) : ORDER;
  const list = async (section: SectionKey, params: Record<string, string>) => (order.includes(section)
    ? (await searchBusinesses({ ...toApiParams({}, origin, city.slug), ...params }, locale)).results : []);
  // The rankings are tied to three launch categories; hide one if it is retired.
  const top = (section: SectionKey, category: string, sort: string) =>
    categories.some((c) => c.slug === category) ? list(section, { category, sort, page_size: "4" }) : Promise.resolve([]);
  const picked = order.includes("picks") ? homepage?.featured ?? [] : [];

  const data = await Promise.all([
    list("nearby", { sort: "nearest", page_size: "8" }),
    Promise.all(picked.map((slug) => getBusiness(slug, locale))),
    list("featured", { placement: "HOMEPAGE", page_size: "3" }),
    top("rankings", "hair", "reviews"),
    top("rankings", "barber", "rating"),
    top("nails", "nails", "reviews"),
    list("recent", { sort: "newest", page_size: "6" }),
  ]).catch((error: unknown) => {
    console.error("Homepage listings failed", error);
    return null;
  });
  const [nearby, picks, sponsored, salons, barbers, nails, recent] = data ?? [[], [], [], [], [], [], []];

  const sections: Record<SectionKey, ReactNode> = {
    banners: <Banners banners={homepage?.banners ?? []} />,
    nearby: (
      <section aria-labelledby="nearby-title" className="shell pt-12 pb-16 lg:pt-16 lg:pb-24">
        <SectionHeader
          id="nearby-title"
          title={t("nearby.title")}
          body={origin ? t("results.fromYou") : t("results.fromCentre", { city: city.name })}
          action={<div className="flex flex-wrap items-center gap-2"><LocateButton className="-ml-2.5" /><Link href="/explore?sort=nearest" className={buttonClasses("secondary")}>{t("results.seeAll")}</Link></div>}
        />
        {nearby.length === 0
          ? <StateMessage kind="empty" title={t("nearby.emptyTitle")} body={t("nearby.emptyBody")} />
          : <Grid businesses={nearby} />}
      </section>
    ),
    picks: picks.some(Boolean) && (
      <section aria-labelledby="picks-title" className="shell pt-12 pb-16 lg:pt-16 lg:pb-24">
        <SectionHeader id="picks-title" title={t("picks.title")} />
        <Grid businesses={picks.filter((b) => b !== null)} />
      </section>
    ),
    featured: <Featured businesses={sponsored} />,
    rankings: <Rankings salons={salons} barbers={barbers} />,
    nails: <NailStudios businesses={nails} />,
    recent: <RecentlyAdded businesses={recent} />,
    partner: <Partner />,
  };
  const shown = data ? order : order.filter((key) => !NEEDS_LISTINGS.includes(key));
  return (
    <>
      <div className="shell pt-8"><SampleNotice businesses={[nearby, picks, sponsored, salons, barbers, nails, recent].flat().filter((b) => b !== null)} /></div>
      {!data && <StateMessage headingLevel="h2" kind="error" title={t("results.errorTitle")} body={t("results.errorBody")} action={<RetryButton />} />}
      {shown.map((key) => <Fragment key={key}>{sections[key]}</Fragment>)}
    </>
  );
}

const Grid = ({ businesses }: { businesses: Business[] }) => (
  <ul className={grid}>{businesses.map((b) => <li key={b.slug}><BusinessCard business={b} /></li>)}</ul>
);

export function HomeSectionsSkeleton() {
  const t = useTranslations("results");
  return (
    <div role="status" className="shell py-20">
      <span className="sr-only">{t("loading")}</span>
      <div className={grid}>{Array.from({ length: 8 }, (_, i) => <BusinessCardSkeleton key={i} />)}</div>
    </div>
  );
}
