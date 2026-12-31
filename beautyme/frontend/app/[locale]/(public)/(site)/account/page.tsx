import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { OwnVisit } from "@/components/visits/own-visit";
import { Link } from "@/i18n/navigation";
import { getUser, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { OwnVisit as Visit } from "@/types/customer";

type Props = PageProps<"/[locale]/account">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "nav" });
  return { title: t("account") };
}

export default async function CustomerOverview({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, nav, visits, account, user, data] = await Promise.all([
    getTranslations("customer"), getTranslations("nav"), getTranslations("visits"), getTranslations("account"), getUser(),
    ownerRequest<Page<Visit>>("customer/appointments", locale, "/account", { when: "upcoming", page_size: "3" }),
  ]);
  const next = data?.results ?? [];
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.03em]">{t("next")}</h1>
      {next.length === 0 && (
        <div className="rounded-card border border-line">
          <StateMessage headingLevel="h2" kind="empty" title={visits("emptyTitle")} body={visits("emptyBody")} action={<Link href="/explore" className={buttonClasses("primary")}>{visits("find")}</Link>} />
        </div>
      )}
      <div className="grid gap-4">{next.map((visit) => <OwnVisit key={visit.id} visit={visit} />)}</div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/account/bookings" className={buttonClasses("secondary")}>{t("allBookings")}</Link>
        <Link href="/favorites" className={buttonClasses("secondary")}>{nav("favorites")}</Link>
      </div>
      {user?.role === "CUSTOMER" && (
        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 rounded-card bg-accent-soft p-5 sm:p-6">
          <p className="font-semibold">{t("ownBusiness")}</p>
          <Link href="/business/register" className={buttonClasses("primary")}>{account("registerTitle")}</Link>
        </div>
      )}
    </div>
  );
}
