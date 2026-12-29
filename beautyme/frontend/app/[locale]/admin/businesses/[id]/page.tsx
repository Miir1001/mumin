import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { StatusActions } from "@/components/admin/status-actions";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { formatDate, formatPhone } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";
import type { AdminBusiness } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/businesses/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.businesses") };
}

const BADGES = ["phone", "identity", "ownership"] as const;

export default async function AdminBusinessPage({ params }: Props) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const [t, owner, missing, b, plans] = await Promise.all([
    getTranslations("admin"), getTranslations("owner"), getTranslations("onboarding.missing"),
    ownerRequest<AdminBusiness>(`owner/businesses/${id}`, locale, `/admin/businesses/${id}`), getPlans(),
  ]);
  if (!b) notFound();
  const flags = b.flags.filter((flag) => !flag.resolved_at);
  const api = `admin/businesses/${b.id}`;
  return (
    <>
      <PageTitle
        title={b.name}
        note={<span className="flex flex-wrap items-center gap-2"><StatusBadge status={b.publication_status} label={owner(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`)} />{b.is_sample && <Badge>{t("sample")}</Badge>}{b.plan !== "FREE" && <Badge tone="accent">{plans?.find((p) => p.code === b.plan)?.names[locale] ?? b.plan}</Badge>}{t("businesses.created")}: {formatDate(b.created_at, true)}</span>}
        actions={(
          <>
            <Link href={`/admin/businesses/${b.id}/edit`} className={buttonClasses("primary")}>{t("businesses.edit")}</Link>
            {b.publication_status === "PUBLISHED" && <Link href={`/business/${b.slug}`} className={buttonClasses("secondary")}>{t("businesses.view")}</Link>}
            <Link href={`/admin/audit-logs?target_type=business&target_id=${b.id}`} className={buttonClasses("secondary")}>{t("businesses.history")}</Link>
          </>
        )}
      />
      <div className="grid gap-6 xl:grid-cols-2 xl:items-start">
        <Panel title={t("businesses.changeStatus")}>
          {b.status_note && <p className="break-words">{owner("reason", { note: b.status_note })}</p>}
          {flags.length > 0 && (
            <div className="rounded-xl bg-warning-soft p-4">
              <h3 className="font-medium text-warning-deep">{t("businesses.flags")}</h3>
              <ul className="mt-1 grid gap-1">{flags.map((flag) => <li key={`${flag.reason}${flag.details}`} className="break-words">{t(`businesses.flag.${flag.reason}`)}: {flag.details}</li>)}</ul>
              <p className="mt-2 text-sm">{t("businesses.flagsBody")}</p>
            </div>
          )}
          {b.missing.length > 0 && (
            <div>
              <p className="text-muted">{t("businesses.missing")}</p>
              <ul className="mt-1 list-disc pl-5">
                {b.missing.map(({ step, code }) => <li key={code}><Link href={`/admin/businesses/${b.id}/edit?tab=${step}`} className="underline underline-offset-4">{missing(code as "phone_missing")}</Link></li>)}
              </ul>
            </div>
          )}
          <div className="flex flex-wrap gap-2"><StatusActions id={b.id} name={b.name} status={b.publication_status} canPublish={b.missing.length === 0} /></div>
        </Panel>
        <Panel title={t("businesses.verifyTitle")}>
          <p className="text-muted">{t("businesses.verifyBody")}</p>
          <ul className="flex flex-wrap gap-2">
            {BADGES.map((v) => <li key={v}><Badge tone={b[`is_${v}_verified`] ? "success" : "neutral"}>{t(`businesses.verified.${v}`)}: {t(b[`is_${v}_verified`] ? "yes" : "no")}</Badge></li>)}
          </ul>
          <div>
            <FormDialog
              trigger={t("businesses.verifyAction")} title={t("businesses.verifyTitle")} body={t("businesses.verifyBody")}
              method="PATCH" path={`owner/businesses/${b.id}`} confirm={t("save")}
              fields={[
                { name: "is_identity_verified", label: t("businesses.verified.identity"), type: "checkbox", value: b.is_identity_verified },
                { name: "is_ownership_verified", label: t("businesses.verified.ownership"), type: "checkbox", value: b.is_ownership_verified },
              ]}
            />
          </div>
        </Panel>
        <Panel title={t("businesses.owners")}>
          {b.owners.length === 0 && <p className="text-muted">{t("businesses.noOwner")}</p>}
          <ul className="divide-y divide-line">
            {b.owners.map((o) => (
              <li key={o.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0">
                <div className="min-w-0">
                  <p className="font-medium break-words">{o.full_name}</p>
                  <p className="text-sm text-muted">{t(`businesses.${o.ownership_role}`)}, {formatPhone(o.phone_number)}</p>
                </div>
                <FormDialog trigger={t("businesses.revoke")} triggerLabel={`${t("businesses.revoke")}: ${o.full_name}`} title={t("businesses.revokeTitle", { name: o.full_name })} body={t("businesses.revokeBody")} method="DELETE" path={`${api}/owners/${o.id}`} confirm={t("businesses.revoke")} />
              </li>
            ))}
          </ul>
          <div>
            <FormDialog
              trigger={t("businesses.assign")} title={t("businesses.assignTitle")} body={t("businesses.assignBody")} path={`${api}/owners`} confirm={t("businesses.assign")}
              fields={[
                { name: "phone", label: t("owners.phone"), type: "tel" },
                { name: "role", label: t("businesses.role"), type: "select", value: "PRIMARY", options: [{ value: "PRIMARY", label: t("businesses.PRIMARY") }, { value: "MANAGER", label: t("businesses.MANAGER") }] },
              ]}
            />
          </div>
        </Panel>
      </div>
    </>
  );
}

const Panel = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="grid gap-4 rounded-card border border-line bg-canvas p-5 sm:p-6"><h2 className="text-xl font-semibold">{title}</h2>{children}</section>
);
