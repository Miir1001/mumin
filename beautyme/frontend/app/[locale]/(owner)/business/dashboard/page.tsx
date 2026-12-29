import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { StatTile } from "@/components/dashboard/stat-tile";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { ownerRequest } from "@/lib/server-session";
import type { ChangeRequest, OwnerBusiness } from "@/types/owner";
import type { Page } from "@/types/admin";

type Props = PageProps<"/[locale]/business/dashboard">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "owner" });
  return { title: t("overview") };
}

export default async function OwnerOverview({ params }: Props) {
  const locale = (await params).locale as Locale;
  const here = "/business/dashboard";
  const [t, changes, businesses, requests] = await Promise.all([
    getTranslations("owner"), getTranslations("changes"),
    ownerRequest<OwnerBusiness[]>("owner/businesses", locale, here).then((list) => list ?? []),
    ownerRequest<Page<ChangeRequest>>("owner/change-requests", locale, here, { page_size: "48" }).then((page) => page?.results ?? []),
  ]);
  const of = (status: OwnerBusiness["publication_status"]) => businesses.filter((b) => b.publication_status === status);
  const questions = requests.filter((r) => r.status === "INFO_REQUESTED");
  const hidden = businesses.filter((b) => b.publication_status === "SUSPENDED" || b.publication_status === "UNPUBLISHED");
  const nothing = questions.length + hidden.length + of("DRAFT").length === 0;

  return (
    <>
      <PageTitle title={t("overview")} />
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile label={t("count.total")} value={String(businesses.length)} />
        <StatTile label={t("count.published")} value={String(of("PUBLISHED").length)} />
        <StatTile label={t("count.drafts")} value={String(of("DRAFT").length)} />
        <StatTile label={t("count.requests")} value={String(requests.filter((r) => r.status === "PENDING" || r.status === "INFO_REQUESTED").length)} />
      </div>
      <h2 className="mt-10 mb-4 text-xl font-semibold">{t("attention")}</h2>
      <div className="rounded-card border border-line bg-canvas">
        {businesses.length === 0
          ? <StateMessage kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={<Link href="/business/onboarding" className={buttonClasses("primary")}>{t("add")}</Link>} />
          : nothing && <StateMessage kind="success" title={t("allGood")} body={t("allGoodBody")} />}
        <ul className="divide-y divide-line">
          {questions.map((r) => (
            <Item key={`r${r.id}`} title={t("question")} body={`${r.business_name}, ${changes(`field.${r.field_name}`)}: ${r.review_note}`} action={<Link href="/business/change-requests" className={buttonClasses("primary", "sm")}>{t("answer")}</Link>} />
          ))}
          {hidden.map((b) => (
            <Item key={b.id} title={`${b.name}: ${t(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`)}`} body={b.is_withheld ? t("checkingBody") : b.status_note ? t("reason", { note: b.status_note }) : t("hiddenBody")} />
          ))}
          {of("DRAFT").map((b) => (
            <Item key={b.id} title={b.name} body={t("stepsLeft", { count: new Set(b.missing.map((m) => m.step)).size })} action={<Link href={`/business/onboarding/${b.id}`} className={buttonClasses("secondary", "sm")}>{t("continue")}</Link>} />
          ))}
        </ul>
      </div>
    </>
  );
}

const Item = ({ title, body, action }: { title: string; body: string; action?: ReactNode }) => (
  <li className="flex flex-wrap items-center justify-between gap-3 p-4 sm:px-6">
    <div className="min-w-0"><p className="font-medium break-words">{title}</p><p className="text-sm break-words text-muted">{body}</p></div>
    {action}
  </li>
);
