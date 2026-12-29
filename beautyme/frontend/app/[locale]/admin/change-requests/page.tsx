import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { ChangeCard } from "@/components/changes/change-card";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getFilterOptions } from "@/lib/filter-options";
import { cx } from "@/lib/cx";
import { formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { AdminChangeRequest, Page } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/change-requests">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.requests") };
}

const STATUSES = ["PENDING", "INFO_REQUESTED", "APPROVED", "REJECTED", "CANCELLED"] as const;

export default async function AdminChangeRequests({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/change-requests";
  const { status, page } = await firstValues(searchParams);
  const [t, changes, data, { districts }] = await Promise.all([
    getTranslations("admin"), getTranslations("changes"),
    ownerRequest<Page<AdminChangeRequest>>("admin/change-requests", locale, path, { status, page }), getFilterOptions(locale),
  ]);
  const requests = data?.results ?? [];
  const note = { name: "note", label: t("requests.note"), type: "textarea" as const, maxLength: 500 };
  return (
    <>
      <PageTitle title={t("nav.requests")} />
      <nav aria-label={t("businesses.status")} className="mb-6">
        <ul className="scroll-strip relative -mx-4 flex gap-2 px-4 sm:mx-0 sm:px-0">
          {[undefined, ...STATUSES].map((s) => (
            <li key={s ?? "all"} className="shrink-0">
              <Link href={s ? `${path}?status=${s}` : path} aria-current={s === status ? "page" : undefined} className={cx("inline-flex min-h-10 items-center rounded-control border px-4 text-sm font-medium", s === status ? "border-ink bg-ink text-white" : "border-control bg-canvas hover:border-ink")}>
                {s ? changes(`status.${s}`) : t("all")}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      {requests.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={changes("emptyTitle")} body={changes("emptyBody")} /></div>}
      <div className="grid gap-4">
        {requests.map((change) => {
          const form = { path: `admin/change-requests/${change.id}` };
          const field = change.field_name;
          return (
            <ChangeCard
              key={change.id} change={change} districts={districts} by={t("requests.by", { name: change.requested_by_name, phone: formatPhone(change.requested_by_phone) })}
              title={<Link href={`/admin/businesses/${change.business_id}`} className="underline underline-offset-4">{change.business_name}</Link>}
            >
              {(change.status === "PENDING" || change.status === "INFO_REQUESTED") && (
                <>
                  <FormDialog {...form} trigger={t("requests.approve")} variant="primary" title={`${t("requests.approve")}: ${changes(`field.${field}`)}`} body={t(field === "OWNERSHIP" || field === "IDENTITY" ? `requests.${field}` : "requests.approveBody")} extra={{ decision: "approve" }} confirm={t("requests.approve")} />
                  <FormDialog {...form} trigger={t("requests.ask")} title={t("requests.ask")} body={t("requests.askBody")} extra={{ decision: "ask" }} fields={[note]} confirm={t("requests.ask")} />
                  <FormDialog {...form} trigger={t("requests.reject")} title={t("requests.reject")} body={t("requests.rejectBody")} extra={{ decision: "reject" }} fields={[note]} confirm={t("requests.reject")} />
                </>
              )}
            </ChangeCard>
          );
        })}
      </div>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ status }} />}
    </>
  );
}
