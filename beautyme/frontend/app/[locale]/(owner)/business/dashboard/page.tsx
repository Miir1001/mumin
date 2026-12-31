import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { StatTile } from "@/components/dashboard/stat-tile";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { formatDate, formatDecimal, formatNumber } from "@/lib/format";
import { share } from "@/lib/scale";
import { ownerRequest } from "@/lib/server-session";
import type { ChangeRequest, OwnerBusiness } from "@/types/owner";
import type { SubscriptionState, Totals } from "@/types/billing";
import type { Page } from "@/types/admin";

type Props = PageProps<"/[locale]/business/dashboard">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "owner" });
  return { title: t("overview") };
}

const TILES = ["opens", "map", "appearance", "phone", "instagram", "website", "contacts", "booking", "favorite"] as const;

export default async function OwnerOverview({ params }: Props) {
  const locale = (await params).locale as Locale;
  const here = "/business/dashboard";
  const [t, changes, stats, businesses, requests, subscriptions, totals, visits, counts] = await Promise.all([
    getTranslations("owner"), getTranslations("changes"), getTranslations("stats"),
    ownerRequest<OwnerBusiness[]>("owner/businesses", locale, here).then((list) => list ?? []),
    ownerRequest<Page<ChangeRequest>>("owner/change-requests", locale, here, { page_size: "48" }).then((page) => page?.results ?? []),
    ownerRequest<SubscriptionState[]>("owner/subscriptions", locale, here).then((list) => list ?? []),
    ownerRequest<Totals>("owner/analytics", locale, here),
    getTranslations("visits"), ownerRequest<Record<string, number>>("owner/appointments/counts", locale, here),
  ]);
  const ending = subscriptions.filter((s) => s.renew_soon && s.is_primary && s.ends_at);
  const plans = ending.length > 0 ? await getPlans() : null;
  const number = (value: number) => formatNumber(value, locale);
  const rate = totals && share(totals.contacts, totals.opens);
  const of = (status: OwnerBusiness["publication_status"]) => businesses.filter((b) => b.publication_status === status);
  const questions = requests.filter((r) => r.status === "INFO_REQUESTED");
  const hidden = businesses.filter((b) => b.publication_status === "SUSPENDED" || b.publication_status === "UNPUBLISHED");
  const waiting = counts?.PENDING ?? 0;
  const nothing = questions.length + hidden.length + of("DRAFT").length + ending.length + waiting === 0;

  return (
    <>
      <PageTitle title={t("overview")} />
      <h2 className="mb-4 text-xl font-semibold">{t("attention")}</h2>
      <div className="rounded-card border border-line bg-canvas">
        {businesses.length === 0
          ? <StateMessage kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={<Link href="/business/onboarding" className={buttonClasses("primary")}>{t("add")}</Link>} />
          : nothing && <StateMessage kind="success" title={t("allGood")} body={t("allGoodBody")} />}
        <ul className="divide-y divide-line">
          {waiting > 0 && <Item title={visits("pendingTitle", { count: waiting })} body={visits("pendingBody")} action={<Link href="/business/appointments?status=PENDING" className={buttonClasses("primary", "sm")}>{visits("answer")}</Link>} />}
          {questions.map((r) => (
            <Item key={`r${r.id}`} title={t("question")} body={`${r.business_name}, ${changes(`field.${r.field_name}`)}: ${r.review_note}`} action={<Link href="/business/change-requests" className={buttonClasses("primary", "sm")}>{t("answer")}</Link>} />
          ))}
          {ending.map((s) => (
            <Item
              key={`s${s.business_id}`} title={t("planEnds", { name: s.business_name, plan: plans?.find((p) => p.code === s.plan)?.names[locale] ?? s.plan, date: formatDate(s.ends_at!) })} body={t("planEndsBody")}
              action={<Link href={`/business/subscription?business=${s.business_id}`} className={buttonClasses("primary", "sm")}>{t("renew")}</Link>}
            />
          ))}
          {hidden.map((b) => (
            <Item key={b.id} title={`${b.name}: ${t(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`)}`} body={b.is_withheld ? t("checkingBody") : b.status_note ? t("reason", { note: b.status_note }) : t("hiddenBody")} />
          ))}
          {of("DRAFT").map((b) => (
            <Item key={b.id} title={b.name} body={t("stepsLeft", { count: new Set(b.missing.map((m) => m.step)).size })} action={<Link href={`/business/onboarding/${b.id}`} className={buttonClasses("secondary", "sm")}>{t("continue")}</Link>} />
          ))}
        </ul>
      </div>
      <div className="mt-10 grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label={t("count.total")} value={String(businesses.length)} />
        <StatTile label={t("count.published")} value={String(of("PUBLISHED").length)} />
        <StatTile label={t("count.drafts")} value={String(of("DRAFT").length)} />
        <StatTile label={t("count.requests")} value={String(requests.filter((r) => r.status === "PENDING" || r.status === "INFO_REQUESTED").length)} />
      </div>
      {totals && businesses.some((b) => b.publication_status !== "DRAFT") && (
        <>
          <div className="mt-10 mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">{stats("last30")}</h2>
            <Link href="/business/analytics" className={buttonClasses("secondary", "sm")}>{stats("title")}</Link>
          </div>
          <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            {TILES.map((key) => <StatTile key={key} label={stats(key)} value={number(totals[key])} />)}
            <StatTile label={stats("conversion")} value={rate == null ? "–" : `${formatDecimal(Math.min(rate, 100), locale)}%`} />
          </div>
        </>
      )}
    </>
  );
}

const Item = ({ title, body, action }: { title: string; body: string; action?: ReactNode }) => (
  <li className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
    <div className="min-w-0"><p className="font-medium break-words">{title}</p><p className="text-sm break-words text-muted">{body}</p></div>
    {action}
  </li>
);
