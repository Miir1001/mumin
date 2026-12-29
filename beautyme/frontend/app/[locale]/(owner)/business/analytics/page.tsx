import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CampaignTable } from "@/components/billing/campaign-table";
import { NoBusiness } from "@/components/billing/no-business";
import { BarChart } from "@/components/charts/bar-chart";
import { BusinessPicker } from "@/components/dashboard/business-picker";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { StatTile } from "@/components/dashboard/stat-tile";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { toBars } from "@/lib/bars";
import { formatDecimal, formatNumber } from "@/lib/format";
import { share } from "@/lib/scale";
import { selectedBusiness } from "@/lib/selected-business";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { BusinessReport, Campaign } from "@/types/billing";

type Props = PageProps<"/[locale]/business/analytics">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "stats" });
  return { title: t("title") };
}

const RANGES = [7, 30, 90, 365];
const TILES = ["appearance", "map", "opens", "contacts", "booking", "favorite"] as const;
const CONTACTS = ["phone", "instagram", "telegram", "website", "directions"] as const;

export default async function Analytics({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/business/analytics";
  const { business, days } = await firstValues(searchParams);
  const [t, billing, ads, { businesses, selected }] = await Promise.all([
    getTranslations("stats"), getTranslations("billing"), getTranslations("ads"), selectedBusiness(locale, path, business),
  ]);
  if (!selected) return <><PageTitle title={t("title")} /><NoBusiness /></>;
  const id = selected.business_id;
  const [report, campaigns] = await Promise.all([
    ownerRequest<BusinessReport>(`owner/businesses/${id}/analytics`, locale, path, { days: RANGES.includes(Number(days)) ? days : undefined }),
    ownerRequest<Campaign[]>(`owner/businesses/${id}/campaigns`, locale, path).then((list) => (list ?? []).filter((c) => c.starts_at)),
  ]);
  if (!report) throw new Error("The analytics endpoint is missing");
  const { totals, previous, series, peers } = report;
  const number = (value: number) => formatNumber(value, locale);
  const percent = (part: number) => {
    const rate = share(part, totals.opens);
    return rate === null ? "–" : `${formatDecimal(Math.min(rate, 100), locale)}%`;
  };
  const heading = "mt-10 mb-4 text-xl font-semibold";
  const chart = (title: string, key: "views" | "seen" | "contacts") => series && (
    <BarChart title={title} keyHeader={t("date")} bars={toBars(series, (s) => s.date, (s) => s[key], report.unit, (date) => t("weekOf", { date }))} />
  );
  return (
    <>
      <PageTitle title={t("title")} note={t("note")} actions={<BusinessPicker label={billing("business")} selected={id} businesses={businesses} />} />
      {report.advanced
        ? <FilterLinks label={t("range")} items={RANGES.map((d) => ({ key: String(d), label: d === 365 ? t("year") : t("last", { days: d }), href: `${path}?business=${id}&days=${d}`, active: d === report.days }))} />
        : <h2 className="mb-4 text-xl font-semibold">{t("last", { days: report.days })}</h2>}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        {TILES.map((key) => <StatTile key={key} label={t(key)} value={number(totals[key])} note={previous ? t("before", { number: number(previous[key]) }) : undefined} />)}
        <StatTile label={t("conversion")} value={percent(totals.contacts)} />
        <StatTile label={t("bookingRate")} value={percent(totals.booking)} />
      </div>
      {series ? (
        <>
          <h2 className={heading}>{t("overTime")}</h2>
          <div className="grid gap-4 xl:grid-cols-2 xl:first:*:col-span-2">
            {chart(t("opens"), "views")}{chart(t("seen"), "seen")}{chart(t("contacts"), "contacts")}
          </div>
        </>
      ) : (
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-card bg-accent-soft p-5 sm:p-6">
          <div><p className="font-semibold">{t("lockedTitle")}</p><p className="mt-0.5 text-muted">{t("lockedBody")}</p></div>
          <Link href={`/business/subscription?business=${id}`} className={buttonClasses("primary")}>{t("seePlans")}</Link>
        </div>
      )}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 xl:grid-cols-[repeat(2,minmax(0,1fr))]">
        <section>
          <h2 className={heading}>{t("byContact")}</h2>
          <DataTable
            caption={t("byContact")} rows={[...CONTACTS]} rowKey={(key) => key} empty={null}
            columns={[{ key: "kind", header: t("kind"), cell: (key) => t(key) }, { key: "number", header: t("number"), numeric: true, cell: (key) => number(totals[key]) }]}
          />
        </section>
        {report.insights && (
          <section>
            <h2 className={heading}>{t("peers")}</h2>
            {peers ? (
              <>
                <DataTable
                  caption={t("peers")} rows={["seen", "opens", "contacts"] as const} rowKey={(key) => key} empty={null}
                  columns={[
                    { key: "metric", header: t("metric"), cell: (key) => t(key) },
                    { key: "you", header: t("you"), numeric: true, cell: (key) => number(key === "seen" ? totals.appearance + totals.map : totals[key]) },
                    { key: "average", header: t("average"), numeric: true, cell: (key) => number(peers[key]) },
                  ]}
                />
                <p className="mt-2 text-sm text-muted">{t("peersBody", { count: peers.businesses })}</p>
              </>
            ) : <p className="rounded-card border border-line bg-canvas p-5 text-muted">{t("peersFew")}</p>}
          </section>
        )}
      </div>
      <h2 className={heading}>{t("ads")}</h2>
      <CampaignTable campaigns={campaigns} empty={<StateMessage kind="empty" title={ads("empty")} action={<Link href={`/business/promotions?business=${id}`} className={buttonClasses("secondary")}>{ads("products")}</Link>} />} />
      {campaigns.length > 0 && <p className="mt-2 text-sm text-muted">{t("adsBody")}</p>}
    </>
  );
}
