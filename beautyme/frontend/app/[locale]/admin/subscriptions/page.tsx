import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { EditPlan } from "@/components/admin/edit-plan";
import { FilterForm } from "@/components/admin/filter-form";
import { Price } from "@/components/business/price";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { AdminPlan, SubscriptionRow, SubscriptionStateName } from "@/types/billing";

type Props = PageProps<"/[locale]/admin/subscriptions">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.subscriptions") };
}

const tones: Record<SubscriptionStateName, BadgeTone> = { ACTIVE: "success", SCHEDULED: "accent", EXPIRED: "neutral", REPLACED: "neutral", REFUNDED: "error" };

export default async function AdminSubscriptions({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/subscriptions";
  const { q, status, plan, page } = await firstValues(searchParams);
  const [t, billing, plans, data] = await Promise.all([
    getTranslations("admin"), getTranslations("billing"),
    ownerRequest<AdminPlan[]>("admin/plans", locale, path).then((list) => list ?? []),
    ownerRequest<Page<SubscriptionRow>>("admin/subscriptions", locale, path, { q, status, plan, page, page_size: "20" }),
  ]);
  const name = (code: string) => plans.find((p) => p.code === code)?.[`name_${locale}`] ?? code;
  const all = <option value="">{t("all")}</option>;
  return (
    <>
      <PageTitle title={t("nav.subscriptions")} />
      <h2 className="text-xl font-semibold">{t("money.plans")}</h2>
      <p className="mt-1 mb-4 text-muted">{t("money.plansNote")}</p>
      <ul className="mb-10 grid gap-4 lg:grid-cols-3">
        {plans.map((p) => (
          <li key={p.id} className="flex items-start justify-between gap-3 rounded-card border border-line bg-canvas p-5">
            <div>
              <h3 className="flex flex-wrap items-center gap-2 font-semibold">{p[`name_${locale}`]}{!p.is_active && <Badge tone="warning">{t("money.off")}</Badge>}</h3>
              <p className="mt-1"><Price value={p.monthly_price} /> <span className="text-sm text-muted">/ {billing("MONTH")}</span></p>
              {p.yearly_price > 0 && <p><Price value={p.yearly_price} /> <span className="text-sm text-muted">/ {billing("YEAR")}</span></p>}
            </div>
            <EditPlan key={`${p.monthly_price}${p.yearly_price}`} plan={p} name={p[`name_${locale}`]} />
          </li>
        ))}
      </ul>
      <h2 className="mb-4 text-xl font-semibold">{t("money.subscriptions")}</h2>
      <FilterForm submit={t("filter")} fields={3}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("money.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={t("businesses.status")} defaultValue={status}>{all}{(["active", "ending", "expired"] as const).map((s) => <option key={s} value={s}>{t(`money.${s}`)}</option>)}</SelectField>
        <SelectField name="plan" label={t("businesses.plan")} defaultValue={plan}>{all}{["PRO", "PLUS"].map((p) => <option key={p} value={p}>{name(p)}</option>)}</SelectField>
      </FilterForm>
      <DataTable
        caption={t("money.subscriptions")}
        rows={data?.results ?? []}
        rowKey={(s) => String(s.id)}
        empty={<StateMessage kind="empty" title={t("none")} body={t("noneBody")} />}
        columns={[
          { key: "business", header: t("money.business"), cell: (s) => <Link href={`/admin/businesses/${s.business_id}`} className="block max-w-64 truncate font-medium underline-offset-4 hover:underline">{s.business_name}</Link> },
          { key: "plan", header: t("businesses.plan"), cell: (s) => name(s.plan) },
          { key: "status", header: t("businesses.status"), cell: (s) => <span className="flex gap-1.5"><Badge tone={tones[s.state]}>{t(`money.${s.state}`)}</Badge>{s.cancelled_at && (s.state === "ACTIVE" || s.state === "SCHEDULED") && <Badge>{t("money.cancelled")}</Badge>}</span> },
          { key: "period", header: t("money.period"), cell: (s) => billing(s.period) },
          { key: "dates", header: t("money.dates"), cell: (s) => `${formatDate(s.starts_at)} – ${formatDate(s.ends_at)}` },
          { key: "amount", header: billing("amount"), numeric: true, cell: (s) => <Price value={s.amount} /> },
          { key: "provider", header: billing("method"), cell: (s) => billing(`provider.${s.provider}`) },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status, plan }} />}
    </>
  );
}
