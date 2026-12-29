import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FilterForm } from "@/components/admin/filter-form";
import { PaymentBadge, PaymentSubject } from "@/components/billing/badges";
import { Price } from "@/components/business/price";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate, formatNumber, formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { AdminPayment } from "@/types/billing";

type Props = PageProps<"/[locale]/admin/payments">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.payments") };
}

export default async function AdminPayments({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/payments";
  const { q, status, provider, page } = await firstValues(searchParams);
  const [t, billing, common, data] = await Promise.all([
    getTranslations("admin"), getTranslations("billing"), getTranslations("common"),
    ownerRequest<Page<AdminPayment>>("admin/payments", locale, path, { q, status, provider, page, page_size: "20" }),
  ]);
  const all = <option value="">{t("all")}</option>;
  return (
    <>
      <PageTitle title={t("nav.payments")} note={t("money.paymentsNote")} />
      <FilterForm submit={t("filter")} fields={3}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("money.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={t("businesses.status")} defaultValue={status}>{all}{(["PENDING", "PAID", "CANCELLED", "REFUNDED"] as const).map((s) => <option key={s} value={s}>{billing(`status.${s}`)}</option>)}</SelectField>
        <SelectField name="provider" label={billing("method")} defaultValue={provider}>{all}{(["PAYME", "CLICK", "MANUAL", "TEST"] as const).map((p) => <option key={p} value={p}>{billing(`provider.${p}`)}</option>)}</SelectField>
      </FilterForm>
      <DataTable
        caption={t("nav.payments")}
        rows={data?.results ?? []}
        rowKey={(p) => String(p.id)}
        empty={<StateMessage headingLevel="h2" kind="empty" title={t("none")} body={t("noneBody")} />}
        columns={[
          { key: "id", header: "№", cell: (p) => p.id },
          { key: "business", header: t("money.business"), cell: (p) => <Link href={`/admin/businesses/${p.business_id}`} className="block max-w-56 truncate font-medium underline-offset-4 hover:underline">{p.business_name}</Link> },
          { key: "for", header: billing("for"), cell: (p) => <span className="block max-w-64 truncate"><PaymentSubject payment={p} /></span> },
          { key: "amount", header: billing("amount"), numeric: true, cell: (p) => <Price value={p.amount} /> },
          { key: "status", header: billing("statusLabel"), cell: (p) => <PaymentBadge status={p.status} /> },
          { key: "method", header: billing("method"), cell: (p) => (p.provider ? billing(`provider.${p.provider}`) : "–") },
          {
            key: "actions", header: t("audit.action"), cell: (p) => {
              const amount = common("price", { amount: formatNumber(p.amount, locale) });
              const label = billing("invoice", { number: p.id });
              if (p.can_confirm) {
                return <FormDialog trigger={t("money.confirm")} triggerLabel={`${t("money.confirm")}: ${label}`} title={`${t("money.confirm")}: ${label}`} body={t("money.confirmBody", { amount })} path={`admin/payments/${p.id}/confirm`} fields={[{ name: "note", label: t("money.confirmNote"), maxLength: 300 }]} confirm={t("money.confirm")} />;
              }
              if (p.status === "PAID") {
                return <FormDialog trigger={t("money.refund")} triggerLabel={`${t("money.refund")}: ${label}`} variant="ghost" title={`${t("money.refund")}: ${label}`} body={t("money.refundBody", { amount })} path={`admin/payments/${p.id}/refund`} fields={[{ name: "note", label: t("money.refundNote"), type: "textarea", maxLength: 300 }]} confirm={t("money.refund")} />;
              }
              return p.note ? <span className="block max-w-64 text-sm whitespace-normal text-muted">{p.note}</span> : "–";
            },
          },
          { key: "created", header: billing("created"), cell: (p) => formatDate(p.created_at, true) },
          { key: "paid", header: billing("paidAt"), cell: (p) => (p.paid_at ? formatDate(p.paid_at, true) : "–") },
          { key: "payer", header: t("money.payer"), cell: (p) => <>{p.payer_name}, <span className="text-muted">{formatPhone(p.payer_phone)}</span></> },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status, provider }} />}
    </>
  );
}
