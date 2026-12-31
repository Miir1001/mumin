import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { StatTile } from "@/components/dashboard/stat-tile";
import { Link } from "@/i18n/navigation";
import { formatNumber } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";
import type { Overview } from "@/types/admin";

type Props = PageProps<"/[locale]/admin">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.overview") };
}

const BUSINESSES = ["total", "published", "draft", "unpublished", "suspended", "phone_verified", "identity_verified", "new"] as const;
const PEOPLE = ["owners", "new_owners", "customers", "new_customers"] as const;

export default async function AdminOverview({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, common, data] = await Promise.all([getTranslations("admin"), getTranslations("common"), ownerRequest<Overview>("admin/overview", locale, "/admin")]);
  if (!data) throw new Error("The overview endpoint is missing");
  const number = (value: number) => formatNumber(value, locale);
  const grid = "grid grid-cols-2 gap-4 xl:grid-cols-4";
  const heading = "mt-10 mb-4 text-xl font-semibold";
  return (
    <>
      <PageTitle title={t("nav.overview")} note={t("overview.note")} />
      <h2 className="mb-4 text-xl font-semibold">{t("overview.queue")}</h2>
      <ul className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <Queue href="/admin/businesses?withheld=true" label={t("overview.withheld")} value={number(data.withheld)} />
        <Queue href="/admin/change-requests?status=PENDING" label={t("overview.requests")} value={number(data.change_requests)} />
        <Queue href="/admin/advertisements?status=PENDING" label={t("overview.campaigns")} value={number(data.campaigns)} />
        <Queue href="/admin/reviews?status=PENDING" label={t("overview.reviews")} value={number(data.reviews)} />
        <Queue href="/admin/reports?status=OPEN" label={t("overview.reports")} value={number(data.reports)} />
      </ul>
      <h2 className={heading}>{t("overview.businesses")}</h2>
      <div className={grid}>{BUSINESSES.map((key) => <StatTile key={key} label={t(`overview.${key}`)} value={number(data.businesses[key])} />)}</div>
      <h2 className={heading}>{t("overview.money")}</h2>
      <div className={grid}>
        {(["subscriptions", "ads"] as const).map((key) => <StatTile key={key} label={t(`overview.${key}`)} value={common("price", { amount: number(data.income[key]) })} />)}
        <StatTile label={t("overview.active_subscriptions")} value={number(data.income.active_subscriptions)} />
        <StatTile label={t("overview.monthly_recurring")} value={common("price", { amount: number(data.income.monthly_recurring) })} />
      </div>
      <h2 className={heading}>{t("overview.people")}</h2>
      <div className={grid}>{PEOPLE.map((key) => <StatTile key={key} label={t(`overview.${key}`)} value={number(data.users[key])} />)}
        <StatTile label={t("overview.bookings")} value={number(data.bookings.total)} />
        <StatTile label={t("overview.newBookings")} value={number(data.bookings.new)} />
      </div>
    </>
  );
}

const Queue = ({ href, label, value }: { href: string; label: string; value: string }) => (
  <li>
    <Link href={href} className="flex items-baseline justify-between gap-4 rounded-card border border-line bg-canvas p-5 hover:border-ink">
      <span className="font-medium">{label}</span><span className="text-3xl font-semibold tabular-nums">{value}</span>
    </Link>
  </li>
);
