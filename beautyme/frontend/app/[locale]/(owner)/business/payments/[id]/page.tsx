import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { PaymentBadge, PaymentSubject } from "@/components/billing/badges";
import { AwaitConfirmation, PayButtons } from "@/components/billing/pay";
import { Price } from "@/components/business/price";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FormDialog } from "@/components/dashboard/quick-form";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getSite } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Payment, Provider } from "@/types/billing";

type Props = PageProps<"/[locale]/business/payments/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, id } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "billing" });
  return { title: t("invoice", { number: id }) };
}

/** `?returned=1` only says that the visitor came back. The status always comes from the API. */
export default async function Invoice({ params, searchParams }: Props) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  if (!/^\d{1,18}$/.test(id)) notFound();
  const [t, { returned }, payment, site] = await Promise.all([
    getTranslations(), firstValues(searchParams),
    ownerRequest<Payment & { providers: Provider[] }>(`owner/payments/${id}`, locale, `/business/payments/${id}`), getSite(),
  ]);
  if (!payment) notFound();
  const billing = (key: string) => t(`billing.${key}` as "billing.for");
  const target = payment.plan ? "subscription" : "promotions";
  const back = <Link href={`/business/${target}?business=${payment.business_id}`} className={buttonClasses("primary")}>{t(payment.plan ? "billing.title" : "ads.title")}</Link>;
  const waiting = payment.status === "PENDING" && returned === "1";
  const rows: [string, ReactNode][] = [
    [billing("for"), <PaymentSubject key="s" payment={payment} />],
    [billing("business"), payment.business_name],
    [billing("amount"), <Price key="p" value={payment.amount} />],
    [billing("created"), formatDate(payment.created_at, true)],
  ];
  if (payment.status === "PENDING") rows.push([billing("payBefore"), formatDate(payment.expires_at, true)]);
  if (payment.paid_at) rows.push([billing("paidAt"), formatDate(payment.paid_at, true)]);
  if (payment.refunded_at) rows.push([billing("refundedAt"), formatDate(payment.refunded_at, true)]);
  if (payment.provider) rows.push([billing("method"), t(`billing.provider.${payment.provider}`)]);
  const email = site?.platform.contact_email;

  return (
    <div className="max-w-2xl">
      <PageTitle title={t("billing.invoice", { number: payment.id })} note={<PaymentBadge status={payment.status} />} />
      <dl className="divide-y divide-line rounded-card border border-line bg-canvas px-5 sm:px-6">
        {rows.map(([label, value]) => (
          <div key={label} className="flex flex-wrap justify-between gap-x-6 gap-y-0.5 py-3.5"><dt className="text-muted">{label}</dt><dd className="min-w-0 font-medium break-words">{value}</dd></div>
        ))}
      </dl>
      <section aria-label={billing("statusLabel")} className="mt-6 rounded-card border border-line bg-canvas p-5 sm:p-6">
        {payment.status === "PAID" && <StateMessage headingLevel="h2" kind="success" title={billing("paidTitle")} body={billing(payment.plan ? "paidPlan" : "paidCampaign")} action={back} />}
        {(payment.status === "EXPIRED" || payment.status === "CANCELLED" || payment.status === "REFUNDED") && <StateMessage headingLevel="h2" kind="empty" title={billing("closedTitle")} body={billing("closedBody")} action={back} />}
        {payment.status === "PENDING" && (
          <div className="grid gap-5">
            {waiting && <AwaitConfirmation />}
            {payment.providers.length > 0 && !waiting && (
              <>
                <div><h2 className="text-xl font-semibold">{billing("payTitle")}</h2><p className="mt-1 text-muted">{billing("payBody")}</p></div>
                <PayButtons id={payment.id} providers={payment.providers} />
              </>
            )}
            {!payment.providers.some((p) => p !== "TEST") && !waiting && (
              <div className="rounded-xl bg-surface p-4">
                <p className="font-medium">{billing("notConnected")}</p>
                {email && <p className="mt-1 text-sm text-muted">{billing("notConnectedBody")} <a href={`mailto:${email}`} className="underline underline-offset-4">{email}</a></p>}
              </div>
            )}
            <div>
              <FormDialog trigger={billing("cancelInvoice")} variant="ghost" title={billing("cancelInvoice")} body={billing("cancelInvoiceBody")} method="DELETE" path={`owner/payments/${payment.id}`} confirm={billing("cancelInvoice")} />
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
