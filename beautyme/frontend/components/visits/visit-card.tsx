import { useLocale, useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { dayOf, formatDate, formatNumber, formatPhone, weekdayOf } from "@/lib/format";
import type { Visit } from "@/types/customer";

/** One appointment as the business sees it, with what can be done now. */
export function VisitCard({ visit, className = "rounded-card border border-line bg-canvas p-4 sm:p-6" }: { visit: Visit; className?: string }) {
  const t = useTranslations("visits");
  const days = useTranslations("days");
  const common = useTranslations("common");
  const locale = useLocale();
  const { status } = visit;
  const act = (action: "confirm" | "decline" | "ownerCancel" | "complete" | "no_show") => {
    const needsReason = action === "decline" || action === "ownerCancel";
    return (
      <FormDialog
        key={action} trigger={t(action)} triggerLabel={t("actionTitle", { action: t(action), name: visit.customer_name })}
        title={t("actionTitle", { action: t(action), name: visit.customer_name })} variant={action === "confirm" || action === "complete" ? "primary" : "secondary"}
        body={t(needsReason ? "declineBody" : `${action}Body` as "confirmBody")} path={`owner/appointments/${visit.id}`}
        extra={{ action: action === "ownerCancel" ? "cancel" : action }} confirm={t(action)}
        fields={needsReason ? [{ name: "reason", label: t("reasonLabel"), type: "textarea", maxLength: 300 }] : []}
      />
    );
  };
  return (
    <article className={className}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <h2 className="font-semibold">{days(String(weekdayOf(dayOf(visit.starts_at))) as "0")}, {formatDate(visit.starts_at, true)}–{formatDate(visit.ends_at, true).slice(11)}</h2>
        <StatusBadge status={status} label={t(`status.${status}`)} />
      </div>
      <p className="mt-1.5 break-words"><span className="font-medium">{visit.customer_name}</span>, <a href={`tel:${visit.customer_phone}`} className="whitespace-nowrap underline underline-offset-4">{formatPhone(visit.customer_phone)}</a></p>
      <p className="break-words text-muted">{visit.service_names[locale]}{visit.employee_name && `, ${t("with", { name: visit.employee_name })}`}, {common("price", { amount: formatNumber(visit.price, locale) })}</p>
      <p className="text-sm break-words text-muted">{visit.business_name}</p>
      {visit.note && <p className="mt-2 rounded-xl bg-surface px-4 py-2.5 break-words">{visit.note}</p>}
      {visit.reason && <p className="mt-2 text-sm break-words text-muted">{t("reason", { note: visit.reason })}</p>}
      {status === "CANCELLED" && visit.cancelled_by_customer && <p className="mt-2 text-sm text-muted">{t("byCustomer")}</p>}
      <div className="mt-4 flex flex-wrap gap-2 empty:hidden">
        {status === "PENDING" && <>{act("confirm")}{act("decline")}</>}
        {status === "CONFIRMED" && visit.has_started && <>{act("complete")}{act("no_show")}</>}
        {status === "CONFIRMED" && !visit.has_started && act("ownerCancel")}
        {status === "NO_SHOW" && act("complete")}
      </div>
    </article>
  );
}
