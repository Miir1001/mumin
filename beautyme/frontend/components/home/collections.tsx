import { useTranslations } from "next-intl";
import { BusinessCard } from "@/components/business/business-card";
import { BusinessRow } from "@/components/business/business-row";
import { buttonClasses } from "@/components/ui/button";
import { SectionHeader } from "@/components/ui/section-header";
import { Link } from "@/i18n/navigation";
import type { Business } from "@/types/business";

type Props = { businesses: Business[] };

/** Only active paid placements belong here. One lead card, the rest stacked. */
export function Featured({ businesses }: Props) {
  const t = useTranslations("featured");
  const [lead, ...rest] = businesses.filter((b) => b.isSponsored);
  if (!lead) return null;
  return (
    <section aria-labelledby="featured-title" className="bg-surface py-16 lg:py-24">
      <div className="shell">
        <SectionHeader id="featured-title" title={t("title")} body={t("body")} />
        <div className="grid gap-x-8 gap-y-10 lg:grid-cols-[1.9fr_1fr]">
          <BusinessCard business={lead} large />
          <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-1">
            {rest.slice(0, 2).map((b) => <BusinessCard key={b.id} business={b} />)}
          </div>
        </div>
      </div>
    </section>
  );
}

function RankedList({ id, title, body, businesses }: { id: string; title: string; body: string } & Props) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-2xl font-semibold tracking-[-0.015em]">{title}</h2>
      <p className="mt-1 mb-3 text-muted">{body}</p>
      <ol className="divide-y divide-line border-t border-line">
        {businesses.map((b, i) => <li key={b.id}><BusinessRow business={b} rank={i + 1} /></li>)}
      </ol>
    </section>
  );
}

export function Rankings({ businesses }: Props) {
  const t = useTranslations("rankings");
  const salons = businesses.filter((b) => b.category === "hair").sort((a, b) => b.weeklyViews - a.weeklyViews);
  const barbers = businesses.filter((b) => b.category === "barber").sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
  return (
    <div className="shell grid gap-x-16 gap-y-14 py-16 lg:grid-cols-2 lg:py-24">
      <RankedList id="trending-title" title={t("trending")} body={t("trendingBody")} businesses={salons.slice(0, 4)} />
      <RankedList id="barbers-title" title={t("barbers")} body={t("barbersBody")} businesses={barbers.slice(0, 4)} />
    </div>
  );
}

export function NailStudios({ businesses }: Props) {
  const t = useTranslations("nails");
  const studios = businesses.filter((b) => b.category === "nails").sort((a, b) => b.weeklyViews - a.weeklyViews).slice(0, 4);
  return (
    <section aria-labelledby="nails-title" className="shell pb-16 lg:pb-24">
      <SectionHeader
        id="nails-title"
        title={t("title")}
        action={<Link href="/?category=nails#results" className={buttonClasses("secondary")}>{t("all")}</Link>}
      />
      <ul className="scroll-strip -mx-4 flex gap-5 px-4 py-1 sm:mx-0 sm:px-0 lg:gap-6">
        {studios.map((b) => <li key={b.id} className="w-[76vw] max-w-72 shrink-0 snap-start lg:w-auto lg:max-w-none lg:flex-1"><BusinessCard business={b} /></li>)}
      </ul>
    </section>
  );
}

export function RecentlyAdded({ businesses }: Props) {
  const t = useTranslations("recent");
  const recent = [...businesses].sort((a, b) => b.addedOn.localeCompare(a.addedOn)).slice(0, 6);
  return (
    <section aria-labelledby="recent-title" className="shell pb-16 lg:pb-24">
      <SectionHeader id="recent-title" title={t("title")} />
      <ul className="grid gap-x-10 border-t border-line md:grid-cols-2 xl:grid-cols-3">
        {recent.map((b) => <li key={b.id} className="border-b border-line"><BusinessRow business={b} /></li>)}
      </ul>
    </section>
  );
}
