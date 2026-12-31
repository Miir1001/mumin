import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FilterForm } from "@/components/admin/filter-form";
import { CampaignTable } from "@/components/billing/campaign-table";
import { Price } from "@/components/business/price";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { AdminProduct, Campaign, CampaignPhase } from "@/types/billing";

type Props = PageProps<"/[locale]/admin/advertisements">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.ads") };
}

type Action = "approve" | "reject" | "suspend" | "resume" | "terminate";

const PHASES: CampaignPhase[] = ["PENDING", "AWAITING_PAYMENT", "SCHEDULED", "RUNNING", "FINISHED", "REJECTED", "SUSPENDED", "TERMINATED", "CANCELLED"];
/** What the API accepts in each phase. */
const ACTIONS: Partial<Record<CampaignPhase, Action[]>> = {
  PENDING: ["approve", "reject"], AWAITING_PAYMENT: ["terminate"], SCHEDULED: ["suspend", "terminate"],
  RUNNING: ["suspend", "terminate"], SUSPENDED: ["resume", "terminate"],
};

export default async function Advertisements({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/advertisements";
  const { q, status, page } = await firstValues(searchParams);
  const [t, ads, panel, products, data] = await Promise.all([
    getTranslations("admin"), getTranslations("ads"), getTranslations("panel"),
    ownerRequest<AdminProduct[]>("admin/ad-products", locale, path).then((list) => list ?? []),
    ownerRequest<Page<Campaign>>("admin/campaigns", locale, path, { q, status, page, page_size: "20" }),
  ]);
  return (
    <>
      <PageTitle title={t("nav.ads")} />
      <h2 className="mb-4 text-xl font-semibold">{t("money.campaigns")}</h2>
      <FilterForm submit={t("filter")} fields={2}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("money.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={t("businesses.status")} defaultValue={status}><option value="">{t("all")}</option>{PHASES.map((p) => <option key={p} value={p}>{ads(`phase.${p}`)}</option>)}</SelectField>
      </FilterForm>
      <CampaignTable
        campaigns={data?.results ?? []}
        empty={<StateMessage kind="empty" title={t("none")} body={t("noneBody")} />}
        first={{ key: "business", header: t("money.business"), cell: (c) => <Link href={`/admin/businesses/${c.business_id}`} className="block max-w-56 truncate font-medium underline-offset-4 hover:underline">{c.business_name}</Link> }}
        actions={(c) => (
          <span className="flex gap-2">
            {(ACTIONS[c.phase] ?? []).map((action) => (
              <FormDialog
                key={action} trigger={t(`ad.${action}`)} triggerLabel={`${t(`ad.${action}`)}: ${c.name}`} variant={action === "approve" || action === "resume" ? "primary" : "secondary"}
                title={`${t(`ad.${action}`)}: ${c.name}`} body={t(`ad.${action}Body`)} path={`admin/campaigns/${c.id}`} extra={{ action }} confirm={t(`ad.${action}`)}
                fields={action === "approve" || action === "resume" ? [] : [{ name: "note", label: t("ad.note"), type: "textarea", maxLength: 500 }]}
              />
            ))}
          </span>
        )}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status }} />}
      <h2 className="mt-10 mb-1 text-xl font-semibold">{t("money.products")}</h2>
      <p className="mb-4 text-muted">{t("money.plansNote")}</p>
      <ul className="max-w-3xl divide-y divide-line rounded-card border border-line bg-canvas px-4 sm:px-6">
        {products.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center justify-between gap-3 py-3.5">
            <div>
              <h3 className="flex flex-wrap items-center gap-2 font-medium">{p[`name_${locale}`]}{!p.is_active && <Badge tone="warning">{t("money.off")}</Badge>}</h3>
              <p className="text-sm text-muted"><Price value={p.price} /> / {ads("days", { count: p.days })}</p>
            </div>
            <FormDialog
              trigger={panel("edit")} triggerLabel={`${panel("edit")}: ${p[`name_${locale}`]}`} title={p[`name_${locale}`]} method="PATCH" path={`admin/ad-products/${p.id}`} confirm={panel("save")}
              fields={[
                { name: "price", label: t("money.price"), type: "number", value: p.price },
                { name: "days", label: t("money.days"), type: "number", value: p.days },
                ...(["uz", "ru", "en"] as const).map((l) => ({ name: `name_${l}`, label: t(`items.name_${l}`), value: p[`name_${l}`], maxLength: 60 })),
                { name: "is_active", label: t("money.is_active"), type: "checkbox", value: p.is_active },
              ]}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
