import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Count, PhaseBadge } from "@/components/billing/badges";
import { Price } from "@/components/business/price";
import { DataTable, type Column } from "@/components/dashboard/data-table";
import { formatDate, formatDecimal } from "@/lib/format";
import { share } from "@/lib/scale";
import type { Campaign } from "@/types/billing";

/** Campaigns with their real numbers. Owners and the Super Admin see the same, with their own actions. */
export function CampaignTable({ campaigns, empty, first, actions }: {
  campaigns: Campaign[]; empty: ReactNode; first?: Column<Campaign>; actions?: (campaign: Campaign) => ReactNode;
}) {
  const t = useTranslations("ads");
  const admin = useTranslations("admin");
  const locale = useLocale();
  const rate = (c: Campaign) => { const part = share(c.clicks, c.impressions); return part === null ? "–" : `${formatDecimal(part, locale)}%`; };
  const columns: Column<Campaign>[] = [
    ...(first ? [first] : []),
    {
      key: "name", header: t("campaign"), cell: (c) => (
        <span className="block max-w-64 whitespace-normal">
          <span className="block font-medium break-words">{c.name}</span>
          {c.review_note && <span className="block text-sm break-words text-muted">{c.review_note}</span>}
        </span>
      ),
    },
    { key: "type", header: t("type"), cell: (c) => t(`placement.${c.placement}`) },
    { key: "phase", header: admin("businesses.status"), cell: (c) => <PhaseBadge phase={c.phase} /> },
    ...(actions ? [{ key: "actions", header: admin("audit.action"), cell: actions }] : []),
    { key: "dates", header: t("dates"), cell: (c) => (c.starts_at && c.ends_at ? `${formatDate(c.starts_at)} – ${formatDate(c.ends_at)}` : t("requested", { date: formatDate(c.requested_start) })) },
    { key: "price", header: t("price"), numeric: true, cell: (c) => <Price value={c.price} /> },
    { key: "impressions", header: t("impressions"), numeric: true, cell: (c) => <Count value={c.impressions} /> },
    { key: "clicks", header: t("clicks"), numeric: true, cell: (c) => <Count value={c.clicks} /> },
    { key: "rate", header: t("rate"), numeric: true, cell: rate },
  ];
  return <DataTable caption={t("mine")} rows={campaigns} rowKey={(c) => String(c.id)} empty={empty} columns={columns} />;
}
