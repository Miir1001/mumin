import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { StateMessage } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { AuditEntry, Page } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/audit-logs">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.audit") };
}

const show = (value: unknown) => (value === null || value === undefined || value === "" ? "–" : typeof value === "object" ? JSON.stringify(value) : String(value));

export default async function AuditLogs({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/audit-logs";
  const { target_type, target_id, page } = await firstValues(searchParams);
  const [t, data] = await Promise.all([
    getTranslations("admin"), ownerRequest<Page<AuditEntry>>("admin/audit-logs", locale, path, { target_type, target_id, page, page_size: "30" }),
  ]);
  // Older entries may name an action that no longer has a text.
  const action = (code: string) => { const key = `actions.${code.replace(".", "_")}` as "actions.business_edited"; return t.has(key) ? t(key) : code; };
  return (
    <>
      <PageTitle title={t("nav.audit")} note={t("audit.note")} />
      <DataTable
        caption={t("nav.audit")}
        rows={data?.results ?? []}
        rowKey={(e) => String(e.id)}
        empty={<StateMessage headingLevel="h2" kind="empty" title={t("none")} />}
        columns={[
          { key: "when", header: t("audit.when"), cell: (e) => <span className="tabular-nums">{formatDate(e.created_at, true)}</span> },
          { key: "action", header: t("audit.action"), cell: (e) => action(e.action) },
          { key: "target", header: t("audit.target"), cell: (e) => <span className="block max-w-60 truncate">{e.target_label}</span> },
          {
            key: "details", header: t("audit.details"), cell: (e) => {
              const changes = Object.entries(e.changes);
              if (!e.note && changes.length === 0) return "–";
              return (
                <div className="max-w-xl min-w-72 whitespace-normal">
                  {e.note && <p className="break-words">{e.note}</p>}
                  {changes.length > 0 && (
                    <details>
                      <summary className="cursor-pointer text-muted">{changes.map(([field]) => field).join(", ")}</summary>
                      <dl className="mt-1 grid gap-1 text-sm break-all">{changes.map(([field, { old, new: next }]) => <div key={field}><dt className="inline font-medium">{field}: </dt><dd className="inline">{show(old)} → {show(next)}</dd></div>)}</dl>
                    </details>
                  )}
                </div>
              );
            },
          },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ target_type, target_id }} />}
    </>
  );
}
