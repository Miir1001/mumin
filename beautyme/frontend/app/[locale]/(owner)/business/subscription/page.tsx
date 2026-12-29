import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PaymentBadge, PaymentSubject } from "@/components/billing/badges";
import { NoBusiness } from "@/components/billing/no-business";
import { OrderPlan } from "@/components/billing/order-plan";
import { PlanFeatures } from "@/components/billing/plan-features";
import { Price } from "@/components/business/price";
import { BusinessPicker } from "@/components/dashboard/business-picker";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { cx } from "@/lib/cx";
import { formatDate, formatNumber } from "@/lib/format";
import { selectedBusiness } from "@/lib/selected-business";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { Payment, Plan, PlanCode } from "@/types/billing";

type Props = PageProps<"/[locale]/business/subscription">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "billing" });
  return { title: t("title") };
}

const RANK: PlanCode[] = ["FREE", "PRO", "PLUS"];

export default async function Subscription({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/business/subscription";
  const { business, page } = await firstValues(searchParams);
  const [t, { businesses, selected }, plans] = await Promise.all([
    getTranslations("billing"), selectedBusiness(locale, path, business), getPlans().then((list) => list ?? []),
  ]);
  if (!selected) return <><PageTitle title={t("title")} /><NoBusiness /></>;
  const payments = await ownerRequest<Page<Payment>>("owner/payments", locale, path, { business: String(selected.business_id), page, page_size: "10" });
  const { plan: current, next, ends_at: ends, is_cancelled: cancelled } = selected;
  const nameOf = (code: PlanCode) => plans.find((p) => p.code === code)?.names[locale] ?? code;
  const lastDay = next?.ends_at ?? ends;
  const mayBuy = selected.is_primary && selected.publication_status === "PUBLISHED";
  const renewal = { method: "PATCH" as const, path: `owner/businesses/${selected.business_id}/subscription` };

  const order = (plan: Plan) => {
    if (!mayBuy || plan.code === "FREE") return null;
    const name = { plan: plan.names[locale] };
    const step = RANK.indexOf(plan.code) - RANK.indexOf(current);
    // Only an upgrade may start before the paid time ends, and only one period can wait.
    if (step <= 0 && next) return null;
    const label = current === "FREE" ? "choose" : step > 0 ? "upgrade" : step === 0 ? "renew" : "downgrade";
    const note = step <= 0 && ends ? t("startsAfter", { date: formatDate(ends) }) : t(current === "FREE" ? "startsNow" : "upgradeBody");
    return <OrderPlan business={selected.business_id} plan={plan} label={t(label, name)} note={note} primary={step >= 0} />;
  };

  return (
    <>
      <PageTitle title={t("title")} note={businesses.length === 1 && selected.business_name} actions={<BusinessPicker label={t("business")} selected={selected.business_id} businesses={businesses} />} />
      <section aria-labelledby="current" className="rounded-card border border-line bg-canvas p-5 sm:p-7">
        <h2 id="current" className="text-sm font-medium text-muted">{t("current")}</h2>
        <p className="mt-1 text-3xl font-semibold tracking-tight">{nameOf(current)}</p>
        <div className="mt-2 grid max-w-2xl gap-1.5">
          {ends ? <p>{t("until", { date: formatDate(ends) })}</p> : <p>{t("freeBody")}</p>}
          {next && <p>{t("next", { plan: nameOf(next.plan), from: formatDate(next.starts_at), to: formatDate(next.ends_at) })}</p>}
          {lastDay && <p className="text-muted">{t(cancelled ? "cancelled" : "noAuto")}</p>}
        </div>
        {selected.is_primary && lastDay && (
          <div className="mt-5">
            {cancelled
              ? <FormDialog {...renewal} trigger={t("resume")} title={t("resume")} body={t("resumeBody")} extra={{ is_cancelled: false }} confirm={t("resume")} />
              : <FormDialog {...renewal} trigger={t("cancel")} title={t("cancel")} body={t("cancelBody", { date: formatDate(lastDay) })} extra={{ is_cancelled: true }} confirm={t("cancel")} />}
          </div>
        )}
      </section>
      <h2 className="mt-10 mb-4 text-xl font-semibold">{t("compare")}</h2>
      {!mayBuy && <p className="mb-4 rounded-xl bg-warning-soft px-4 py-3 text-warning-deep">{t(selected.is_primary ? "hiddenNote" : "managerNote")}</p>}
      <ul className="grid gap-4 xl:auto-cols-fr xl:grid-flow-col">
        {plans.map((plan, i) => (
          <li key={plan.code} className={cx("flex flex-col rounded-card border bg-canvas p-5 sm:p-6", plan.code === current ? "border-ink" : "border-line")}>
            <h3 className="flex flex-wrap items-center gap-2 text-lg font-semibold">{plan.names[locale]}{plan.code === current && <Badge tone="success">{t("yours")}</Badge>}</h3>
            {plan.descriptions[locale] && <p className="mt-1 text-sm text-muted">{plan.descriptions[locale]}</p>}
            <p className="mt-3 text-2xl font-semibold tracking-tight"><Price value={plan.monthly_price} /> <span className="text-sm font-normal text-muted">/ {t("MONTH")}</span></p>
            {plan.yearly_price > 0 && <p className="text-sm text-muted">{t("perYear", { price: formatNumber(plan.yearly_price, locale) })}</p>}
            <PlanFeatures plan={plan} previous={plans[i - 1]} previousName={plans[i - 1]?.names[locale]} />
            <div className="mt-auto pt-6 empty:hidden">{order(plan)}</div>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 mb-4 text-xl font-semibold">{t("history")}</h2>
      <DataTable
        caption={t("history")}
        rows={payments?.results ?? []}
        rowKey={(p) => String(p.id)}
        empty={<StateMessage kind="empty" title={t("historyEmpty")} />}
        columns={[
          { key: "id", header: "№", cell: (p) => p.id },
          { key: "created", header: t("created"), cell: (p) => formatDate(p.created_at) },
          { key: "for", header: t("for"), cell: (p) => <span className="block max-w-72 truncate"><PaymentSubject payment={p} /></span> },
          { key: "amount", header: t("amount"), numeric: true, cell: (p) => <Price value={p.amount} /> },
          { key: "status", header: t("statusLabel"), cell: (p) => <PaymentBadge status={p.status} /> },
          { key: "method", header: t("method"), cell: (p) => (p.provider ? t(`provider.${p.provider}`) : "–") },
          { key: "open", header: t("open"), cell: (p) => <Link href={`/business/payments/${p.id}`} aria-label={`${t("open")}: ${t("invoice", { number: p.id })}`} className={buttonClasses("secondary", "sm")}>{t("open")}</Link> },
        ]}
      />
      {payments && <PageLinks page={payments.page} pageCount={payments.page_count} path={path} query={{ business: String(selected.business_id) }} />}
    </>
  );
}
