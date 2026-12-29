import { useLocale, useTranslations } from "next-intl";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { formatNumber } from "@/lib/format";
import type { CampaignPhase, Payment, PaymentStatus } from "@/types/billing";

const phases: Record<CampaignPhase, BadgeTone> = {
  PENDING: "warning", AWAITING_PAYMENT: "warning", SCHEDULED: "accent", RUNNING: "success", FINISHED: "neutral",
  REJECTED: "error", SUSPENDED: "error", TERMINATED: "error", CANCELLED: "neutral",
};
const payments: Record<PaymentStatus, BadgeTone> = {
  PENDING: "warning", EXPIRED: "neutral", PAID: "success", CANCELLED: "neutral", REFUNDED: "error",
};

export function PhaseBadge({ phase }: { phase: CampaignPhase }) {
  return <Badge tone={phases[phase]}>{useTranslations("ads")(`phase.${phase}`)}</Badge>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={payments[status]}>{useTranslations("billing")(`status.${status}`)}</Badge>;
}

/** What an invoice is for: a plan with its period, or a campaign with its type. */
export function PaymentSubject({ payment }: { payment: Payment }) {
  const t = useTranslations();
  const locale = useLocale();
  if (payment.plan_names && payment.period) return `${payment.plan_names[locale]}, ${t(`billing.${payment.period}`)}`;
  return payment.placement ? `${t(`ads.placement.${payment.placement}`)}: ${payment.campaign}` : null;
}

export const Count = ({ value }: { value: number }) => formatNumber(value, useLocale());
