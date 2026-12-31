import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ReviewActions } from "@/components/admin/review-actions";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Stars } from "@/components/reviews/stars";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { Report } from "@/types/customer";

type Props = PageProps<"/[locale]/admin/reports">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.reports") };
}

const STATUSES = ["OPEN", "RESOLVED", "DISMISSED"] as const;
const tones: Record<Report["status"], BadgeTone> = { OPEN: "warning", RESOLVED: "success", DISMISSED: "neutral" };

export default async function AdminReports({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/reports";
  const { status, page } = await firstValues(searchParams);
  const [t, reasons, visits, data] = await Promise.all([
    getTranslations("admin"), getTranslations("report"), getTranslations("visits"),
    ownerRequest<Page<Report>>("admin/reports", locale, path, { status, page, page_size: "20" }),
  ]);
  const reports = data?.results ?? [];
  return (
    <>
      <PageTitle title={t("nav.reports")} />
      <FilterLinks label={visits("statusFilter")} items={[undefined, ...STATUSES].map((s) => ({
        key: s ?? "all", label: s ? t(`reports.${s}`) : t("all"), href: s ? `${path}?status=${s}` : path, active: s === status,
      }))} />
      {reports.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("none")} /></div>}
      <ul className="grid max-w-4xl gap-4">
        {reports.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-canvas p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5"><h2 className="font-semibold">{reasons(`reason.${r.reason}`)}</h2><Badge tone={tones[r.status]}>{t(`reports.${r.status}`)}</Badge></div>
            <p className="mt-0.5 text-sm break-words text-muted">{t(r.review ? "reports.aboutReview" : "reports.about")}: <Link href={`/admin/businesses/${r.business_id}`} className="underline underline-offset-4">{r.business_name}</Link></p>
            <p className="text-sm break-words text-muted">{t("reports.by", { name: r.reporter_name, phone: formatPhone(r.reporter_phone) })}, {formatDate(r.created_at, true)}</p>
            {r.text && <p className="mt-2 break-words whitespace-pre-line">{r.text}</p>}
            {r.review && (
              <div className="mt-3 rounded-xl bg-surface px-4 py-3">
                <Stars value={r.review.rating} />
                {r.review.text && <p className="mt-1 break-words whitespace-pre-line">{r.review.text}</p>}
                <div className="mt-3 flex flex-wrap gap-2 empty:hidden"><ReviewActions review={r.review} /></div>
              </div>
            )}
            {r.note && <p className="mt-3 text-sm break-words text-muted">{t("reports.noteShown", { note: r.note })}</p>}
            {r.status === "OPEN" && (
              <div className="mt-4 flex flex-wrap gap-2">
                {(["resolve", "dismiss"] as const).map((action) => (
                  <FormDialog key={action} path={`admin/reports/${r.id}`} trigger={t(`reports.${action}`)} variant={action === "resolve" ? "primary" : "secondary"} title={t(`reports.${action}`)} body={t(`reports.${action}Body`)} extra={{ action }} fields={[{ name: "note", label: t("reports.noteLabel"), type: "textarea", maxLength: 500 }]} confirm={t(`reports.${action}`)} />
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ status }} />}
    </>
  );
}
