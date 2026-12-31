import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { NoBusiness } from "@/components/billing/no-business";
import { BusinessPicker } from "@/components/dashboard/business-picker";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog, QuickForm } from "@/components/dashboard/quick-form";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { VisitCard } from "@/components/visits/visit-card";
import { WeekCalendar } from "@/components/visits/week-calendar";
import { Link } from "@/i18n/navigation";
import { addDays, formatDate, tashkentDay, weekdayOf } from "@/lib/format";
import { selectedBusiness } from "@/lib/selected-business";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { Calendar, Visit } from "@/types/customer";

type Props = PageProps<"/[locale]/business/appointments">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "visits" });
  return { title: t("title") };
}

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW", "DECLINED", "CANCELLED"] as const;
const path = "/business/appointments";

export default async function Appointments({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const query = await firstValues(searchParams);
  const isCalendar = query.view === "calendar";
  const t = await getTranslations("visits");
  return (
    <>
      <PageTitle title={t("title")} note={t("autoComplete")} />
      <FilterLinks label={t("view")} items={[
        { key: "list", label: t("list"), href: path, active: !isCalendar },
        { key: "calendar", label: t("calendar"), href: `${path}?view=calendar`, active: isCalendar },
      ]} />
      {isCalendar ? <Week locale={locale} wanted={query.business} from={query.from} /> : <List locale={locale} status={query.status} page={query.page} />}
    </>
  );
}

/** Of all businesses together, so that no request is overlooked. */
async function List({ locale, status, page }: { locale: Locale; status?: string; page?: string }) {
  const [t, counts, data] = await Promise.all([
    getTranslations("visits"), ownerRequest<Record<string, number>>("owner/appointments/counts", locale, path),
    ownerRequest<Page<Visit>>("owner/appointments", locale, path, { status: STATUSES.find((s) => s === status), page, page_size: "20" }),
  ]);
  const visits = data?.results ?? [];
  return (
    <>
      <FilterLinks label={t("statusFilter")} items={[undefined, ...STATUSES].map((s) => ({
        key: s ?? "all", href: s ? `${path}?status=${s}` : path, active: s === status, label: s ? `${t(`status.${s}`)} (${counts?.[s] ?? 0})` : t("all"),
      }))} />
      {visits.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("ownerEmpty")} body={t("ownerEmptyBody")} /></div>}
      <div className="grid max-w-4xl gap-4">{visits.map((v) => <VisitCard key={v.id} visit={v} />)}</div>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ status }} />}
    </>
  );
}

async function Week({ locale, wanted, from }: { locale: Locale; wanted?: string; from?: string }) {
  const today = tashkentDay();
  const day = from && /^20\d\d-\d\d-\d\d$/.test(from) && !Number.isNaN(Date.parse(from)) ? from : today;
  const start = addDays(day, -weekdayOf(day));
  const [t, panel, billing, { businesses, selected }] = await Promise.all([
    getTranslations("visits"), getTranslations("panel"), getTranslations("billing"), selectedBusiness(locale, path, wanted),
  ]);
  if (!selected) return <NoBusiness />;
  const id = selected.business_id;
  const data = await ownerRequest<Calendar>(`owner/businesses/${id}/calendar`, locale, path, { start, end: addDays(start, 6) });
  if (!data) throw new Error("The calendar endpoint is missing");
  const to = (days: number) => `${path}?view=calendar&business=${id}&from=${addDays(start, days)}`;
  const arrow = buttonClasses("secondary", "sm", "!px-3");
  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Link href={to(-7)} aria-label={t("earlier")} className={arrow}><ChevronLeft aria-hidden className="size-4" /></Link>
          <Link href={to(7)} aria-label={t("later")} className={arrow}><ChevronRight aria-hidden className="size-4" /></Link>
          <Link href={`${path}?view=calendar&business=${id}`} className={buttonClasses("secondary", "sm")}>{t("today")}</Link>
          <h2 className="ml-1 text-lg font-semibold tabular-nums">{t("week", { from: formatDate(start), to: formatDate(addDays(start, 6)) })}</h2>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <BusinessPicker label={billing("business")} selected={id} businesses={businesses} query={{ view: "calendar", from: start }} />
          <FormDialog
            trigger={t("block")} size="md" title={t("block")} body={t("blockBody")} path={`owner/businesses/${id}/blocks`} confirm={t("block")}
            fields={[
              ...(data.employees.length > 0 ? [{ name: "employee", label: t("blockWho"), type: "select" as const, options: [{ value: "", label: t("blockEveryone") }, ...data.employees.map((e) => ({ value: String(e.id), label: e.name }))] }] : []),
              { name: "starts_at", label: t("blockFrom"), type: "datetime-local", value: `${today}T09:00`, min: `${today}T00:00` },
              { name: "ends_at", label: t("blockTo"), type: "datetime-local", value: `${today}T18:00`, min: `${today}T00:00` },
              { name: "note", label: t("blockNote"), maxLength: 120 },
            ]}
          />
        </div>
      </div>
      <WeekCalendar business={id} start={start} today={today} data={data} />
      <section className="mt-8 max-w-2xl rounded-card border border-line bg-canvas p-5 sm:p-7">
        <h2 className="text-xl font-semibold">{t("online")}</h2>
        <p className="mt-1 mb-4 text-muted">{t("onlineBody")}</p>
        <QuickForm key={id} method="PATCH" path={`owner/businesses/${id}/bookings`} confirm={panel("save")} fields={[{ name: "accepts_bookings", label: t("accept"), type: "checkbox", value: data.accepts_bookings }]} />
      </section>
    </>
  );
}
