import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FilterForm } from "@/components/admin/filter-form";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { Visit } from "@/types/customer";

type Props = PageProps<"/[locale]/admin/bookings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.bookings") };
}

const STATUSES = ["PENDING", "CONFIRMED", "COMPLETED", "NO_SHOW", "DECLINED", "CANCELLED"] as const;

export default async function AdminBookings({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/bookings";
  const { q, status, page } = await firstValues(searchParams);
  const [t, visits, data] = await Promise.all([
    getTranslations("admin"), getTranslations("visits"),
    ownerRequest<Page<Visit>>("admin/appointments", locale, path, { q, status: STATUSES.find((s) => s === status), page, page_size: "20" }),
  ]);
  return (
    <>
      <PageTitle title={t("nav.bookings")} note={t("bookings.note")} />
      <FilterForm submit={t("filter")} fields={2}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("bookings.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={visits("statusFilter")} defaultValue={status}>
          <option value="">{t("all")}</option>{STATUSES.map((s) => <option key={s} value={s}>{visits(`status.${s}`)}</option>)}
        </SelectField>
      </FilterForm>
      <DataTable
        caption={t("nav.bookings")} rows={data?.results ?? []} rowKey={(v) => String(v.id)}
        empty={<StateMessage headingLevel="h2" kind="empty" title={t("none")} body={t("noneBody")} />}
        columns={[
          { key: "when", header: t("bookings.when"), cell: (v) => <span className="tabular-nums">{formatDate(v.starts_at, true)}</span> },
          { key: "business", header: t("money.business"), cell: (v) => <Link href={`/admin/businesses/${v.business_id}`} className="block max-w-56 truncate underline underline-offset-4">{v.business_name}</Link> },
          { key: "customer", header: t("bookings.customer"), cell: (v) => <><span className="block max-w-48 truncate">{v.customer_name}</span><span className="text-sm text-muted">{formatPhone(v.customer_phone)}</span></> },
          { key: "service", header: t("bookings.service"), cell: (v) => <><span className="block max-w-56 truncate">{v.service_names[locale]}</span><span className="text-sm text-muted">{v.employee_name}</span></> },
          { key: "status", header: visits("statusFilter"), cell: (v) => <><StatusBadge status={v.status} label={visits(`status.${v.status}`)} />{v.reason && <span className="mt-1 block max-w-64 truncate text-sm text-muted">{v.reason}</span>}</> },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status }} />}
    </>
  );
}
