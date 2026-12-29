import { useLocale, useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { ReviewDialog } from "@/components/reviews/review-dialog";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { dayOf, formatDate, formatNumber, weekdayOf } from "@/lib/format";
import type { OwnVisit as Visit } from "@/types/customer";

/** One booking as the customer sees it. */
export function OwnVisit({ visit }: { visit: Visit }) {
  const t = useTranslations("visits");
  const days = useTranslations("days");
  const common = useTranslations("common");
  const locale = useLocale();
  const { business, status } = visit;
  const isOpen = status === "PENDING" || status === "CONFIRMED";
  const why = visit.reason ? t("reason", { note: visit.reason })
    : status === "CANCELLED" && visit.cancelled_by_customer ? t("byYou")
      : status === "DECLINED" ? t("unanswered") : null;
  return (
    <article className="grid gap-4 rounded-card border border-line bg-canvas p-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center sm:p-5">
      <span className="relative hidden aspect-square overflow-hidden rounded-xl sm:block"><Photo src={business.cover_url} category={business.category} sizes="14rem" /></span>
      <div className="min-w-0">
        <StatusBadge status={status} label={t(`status.${status}`)} />
        <h2 className="mt-1.5 text-lg font-semibold break-words">
          {business.is_public ? <Link href={`/business/${business.slug}`} className="underline-offset-4 hover:underline">{business.name}</Link> : business.name}
        </h2>
        <p className="font-medium">{days(String(weekdayOf(dayOf(visit.starts_at))) as "0")}, {formatDate(visit.starts_at, true)}</p>
        <p className="break-words text-muted">
          {visit.service_names[locale]}{visit.employee_name && `, ${t("with", { name: visit.employee_name })}`}, {common("price", { amount: formatNumber(visit.price, locale) })}
        </p>
        {isOpen && business.address && <p className="text-sm break-words text-muted">{business.address}</p>}
        {why && <p className="mt-1 text-sm break-words text-muted">{why}</p>}
        {isOpen && !visit.can_cancel && <p className="mt-1 text-sm text-muted">{t("lateCancel")}</p>}
      </div>
      <div className="flex flex-wrap gap-2 sm:max-w-44 sm:justify-end">
        {visit.can_review && <ReviewDialog name={business.name} appointment={visit.id} />}
        {isOpen && business.phone && <a href={`tel:${business.phone}`} aria-label={t("callName", { name: business.name })} className={buttonClasses("secondary", "sm")}>{t("call")}</a>}
        {visit.can_cancel && <FormDialog method="DELETE" path={`customer/appointments/${visit.id}`} trigger={t("cancel")} triggerLabel={`${t("cancel")}: ${business.name}`} title={t("cancelTitle", { name: business.name })} body={t("cancelBody")} confirm={t("cancel")} />}
        {!isOpen && business.is_public && <Link href={`/booking?business=${business.slug}`} aria-label={`${t("again")}: ${business.name}`} className={buttonClasses("secondary", "sm")}>{t("again")}</Link>}
      </div>
    </article>
  );
}
