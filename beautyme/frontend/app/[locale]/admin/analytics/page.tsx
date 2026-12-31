import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { BarChart } from "@/components/charts/bar-chart";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { StatTile } from "@/components/dashboard/stat-tile";
import { StateMessage } from "@/components/ui/states";
import { toBars } from "@/lib/bars";
import { formatNumber } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { PlatformReport } from "@/types/billing";

type Props = PageProps<"/[locale]/admin/analytics">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.analytics") };
}

const RANGES = [7, 30, 90, 365];

export default async function PlatformAnalytics({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/analytics";
  const { days } = await firstValues(searchParams);
  const [t, stats, common, data] = await Promise.all([
    getTranslations("admin"), getTranslations("stats"), getTranslations("common"),
    ownerRequest<PlatformReport>("admin/analytics", locale, path, { days: RANGES.includes(Number(days)) ? days : undefined }),
  ]);
  if (!data) throw new Error("The analytics endpoint is missing");
  const number = (value: number) => formatNumber(value, locale);
  const money = (value: number) => common("price", { amount: number(value) });
  const heading = "mt-10 mb-4 text-xl font-semibold";
  const grid = "grid grid-cols-2 gap-4 xl:grid-cols-4";
  const chart = (title: string, key: "subscriptions" | "ads" | "new_businesses" | "bookings") => (
    <BarChart title={title} keyHeader={t("stats.month")} bars={toBars(data.months, (m) => m.month, (m) => m[key], "month", (date) => date)} />
  );
  const places = (title: string, rows: PlatformReport["categories"]) => (
    <section>
      <h2 className={heading}>{title}</h2>
      <DataTable
        caption={title} rows={rows} rowKey={(r) => r.names.uz} empty={<StateMessage kind="empty" title={t("none")} />}
        columns={[
          { key: "name", header: t("stats.name"), cell: (r) => r.names[locale] },
          { key: "businesses", header: t("stats.businesses"), numeric: true, cell: (r) => number(r.businesses) },
          { key: "opens", header: stats("opens"), numeric: true, cell: (r) => number(r.opens) },
          { key: "contacts", header: stats("contacts"), numeric: true, cell: (r) => number(r.contacts) },
        ]}
      />
    </section>
  );
  return (
    <>
      <PageTitle title={t("nav.analytics")} note={t("stats.note")} />
      <h2 className="mb-4 text-xl font-semibold">{t("stats.now")}</h2>
      <div className={grid}>{(["total", "active", "paid", "free"] as const).map((key) => <StatTile key={key} label={t(`stats.${key}`)} value={number(data.businesses[key])} />)}</div>
      <h2 className={heading}>{t("stats.byMonth")}</h2>
      <div className="grid gap-4 xl:grid-cols-2">
        {chart(t("stats.subscriptions"), "subscriptions")}{chart(t("stats.ads"), "ads")}{chart(t("stats.new"), "new_businesses")}{chart(t("stats.bookings"), "bookings")}
      </div>
      <h2 className={heading}>{t("stats.inPeriod")}</h2>
      <FilterLinks label={stats("range")} items={RANGES.map((d) => ({ key: String(d), label: d === 365 ? stats("year") : stats("last", { days: d }), href: `${path}?days=${d}`, active: d === data.days }))} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatTile label={t("overview.subscriptions")} value={money(data.income.subscriptions)} />
        <StatTile label={t("overview.ads")} value={money(data.income.ads)} />
        <StatTile label={t("stats.new")} value={number(data.businesses.new)} />
        <StatTile label={t("stats.owners")} value={number(data.users.owners)} />
        <StatTile label={t("stats.customers")} value={number(data.users.customers)} />
        <StatTile label={t("stats.bookings")} value={number(data.bookings)} />
      </div>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-6 xl:grid-cols-[repeat(2,minmax(0,1fr))]">{places(t("stats.categories"), data.categories)}{places(t("stats.districts"), data.districts)}</div>
    </>
  );
}
