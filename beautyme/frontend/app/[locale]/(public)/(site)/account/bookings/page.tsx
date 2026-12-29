import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { PageLinks } from "@/components/dashboard/page-links";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { OwnVisit } from "@/components/visits/own-visit";
import { Link } from "@/i18n/navigation";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { OwnVisit as Visit } from "@/types/customer";

type Props = PageProps<"/[locale]/account/bookings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "customer" });
  return { title: t("bookings") };
}

export default async function CustomerBookings({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/account/bookings";
  const { when, page, sent } = await firstValues(searchParams);
  const tab = when === "past" ? "past" : "upcoming";
  const [t, customer, data] = await Promise.all([
    getTranslations("visits"), getTranslations("customer"),
    ownerRequest<Page<Visit>>("customer/appointments", locale, path, { when: tab, page, page_size: "12" }),
  ]);
  const visits = data?.results ?? [];
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.03em]">{customer("bookings")}</h1>
      {sent && (
        <div role="status" className="mb-6 rounded-card bg-success-soft p-5 text-success-deep">
          <p className="font-semibold">{t("sentTitle")}</p><p>{t("sentBody")}</p>
        </div>
      )}
      <FilterLinks label={t("which")} items={(["upcoming", "past"] as const).map((key) => ({ key, label: t(key), href: key === "past" ? `${path}?when=past` : path, active: key === tab }))} />
      {visits.length === 0 && (
        <div className="rounded-card border border-line bg-canvas">
          <StateMessage headingLevel="h2" kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={<Link href="/explore" className={buttonClasses("primary")}>{t("find")}</Link>} />
        </div>
      )}
      <div className="grid gap-4">{visits.map((visit) => <OwnVisit key={visit.id} visit={visit} />)}</div>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ when: tab }} />}
    </div>
  );
}
