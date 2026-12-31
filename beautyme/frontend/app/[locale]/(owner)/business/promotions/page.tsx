import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { CampaignTable } from "@/components/billing/campaign-table";
import { NoBusiness } from "@/components/billing/no-business";
import { PayCampaign } from "@/components/billing/pay";
import { Price } from "@/components/business/price";
import { BusinessPicker } from "@/components/dashboard/business-picker";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StateMessage } from "@/components/ui/states";
import { tashkentDay } from "@/lib/format";
import { selectedBusiness } from "@/lib/selected-business";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Campaign, Product } from "@/types/billing";

type Props = PageProps<"/[locale]/business/promotions">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "ads" });
  return { title: t("title") };
}

export default async function Promotions({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/business/promotions";
  const { business } = await firstValues(searchParams);
  const [t, billing, { businesses, selected }] = await Promise.all([
    getTranslations("ads"), getTranslations("billing"), selectedBusiness(locale, path, business),
  ]);
  if (!selected) return <><PageTitle title={t("title")} /><NoBusiness /></>;
  const api = `owner/businesses/${selected.business_id}/campaigns`;
  const [products, campaigns] = await Promise.all([
    ownerRequest<Product[]>("owner/ad-products", locale, path).then((list) => list ?? []),
    ownerRequest<Campaign[]>(api, locale, path).then((list) => list ?? []),
  ]);
  const mayBuy = selected.is_primary && selected.publication_status === "PUBLISHED";
  const today = tashkentDay();
  return (
    <>
      <PageTitle title={t("title")} note={t("intro")} actions={<BusinessPicker label={billing("business")} selected={selected.business_id} businesses={businesses} />} />
      <h2 className="mb-4 text-xl font-semibold">{t("products")}</h2>
      {!mayBuy && <p className="mb-4 rounded-xl bg-warning-soft px-4 py-3 text-warning-deep">{billing(selected.is_primary ? "hiddenNote" : "managerNote")}</p>}
      {products.length === 0 && <p className="text-muted">{t("noProducts")}</p>}
      <ul className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
        {products.map((p) => (
          <li key={p.placement} className="flex flex-col rounded-card border border-line bg-canvas p-5">
            <h3 className="font-semibold">{p.names[locale]}</h3>
            <p className="mt-1 mb-4 text-[0.9375rem] text-muted">{t(`about.${p.placement}`)}</p>
            <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
              <p><span className="text-lg font-semibold"><Price value={p.price} /></span> <span className="text-sm text-muted">/ {t("days", { count: p.days })}</span></p>
              {mayBuy && (
                <FormDialog
                  trigger={t("order")} triggerLabel={`${t("order")}: ${p.names[locale]}`} title={t("orderTitle", { name: p.names[locale] })} body={t("orderBody")}
                  path={api} extra={{ placement: p.placement }} confirm={t("order")}
                  fields={[
                    { name: "name", label: t("name"), hint: t("nameHint"), maxLength: 80 },
                    { name: "start", label: t("start"), hint: t("startHint"), type: "date", value: today, min: today, max: tashkentDay(90) },
                  ]}
                />
              )}
            </div>
          </li>
        ))}
      </ul>
      <h2 className="mt-10 mb-4 text-xl font-semibold">{t("mine")}</h2>
      <CampaignTable
        campaigns={campaigns}
        empty={<StateMessage kind="empty" title={t("empty")} body={t("emptyBody")} />}
        actions={selected.is_primary ? (c) => (c.phase === "PENDING" || c.phase === "AWAITING_PAYMENT") && (
          <span className="flex items-start gap-2">
            {c.phase === "AWAITING_PAYMENT" && mayBuy && <PayCampaign id={c.id} name={c.name} />}
            <FormDialog trigger={t("cancel")} triggerLabel={`${t("cancel")}: ${c.name}`} variant="ghost" title={t("cancel")} body={t("cancelBody")} method="DELETE" path={`owner/campaigns/${c.id}`} confirm={t("cancel")} />
          </span>
        ) : undefined}
      />
    </>
  );
}
