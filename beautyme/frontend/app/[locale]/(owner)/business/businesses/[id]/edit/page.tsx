import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { BusinessEditor } from "@/components/editor/business-editor";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link, redirect } from "@/i18n/navigation";
import { getPlans, getSite } from "@/lib/api";
import { getFilterOptions } from "@/lib/filter-options";
import { offersIn } from "@/lib/plans";
import { ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { SubscriptionState } from "@/types/billing";
import type { ChangeRequest, OwnerBusiness, OwnerEmployee, OwnerManagers, OwnerOffer } from "@/types/owner";

type Props = PageProps<"/[locale]/business/businesses/[id]/edit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "owner" });
  return { title: t("edit") };
}

export default async function EditBusiness({ params }: Props) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const here = `/business/businesses/${id}/edit`;
  const [t, editor, business, employees, offers, requests, options, site] = await Promise.all([
    getTranslations("owner"), getTranslations("editor"),
    ownerRequest<OwnerBusiness>(`owner/businesses/${id}`, locale, here),
    ownerRequest<OwnerEmployee[]>(`owner/businesses/${id}/employees`, locale, here),
    ownerRequest<OwnerOffer[]>(`owner/businesses/${id}/offers`, locale, here),
    ownerRequest<Page<ChangeRequest>>("owner/change-requests", locale, here, { page_size: "48" }),
    getFilterOptions(locale), getSite(),
  ]);
  if (!business) notFound();
  if (business.publication_status === "DRAFT") return redirect({ href: `/business/onboarding/${id}`, locale });
  if (business.is_withheld || business.publication_status === "SUSPENDED") {
    const email = site?.platform.contact_email;
    return (
      <>
        <PageTitle title={business.name} />
        <div className="rounded-card border border-line bg-canvas">
          <StateMessage
            headingLevel="h2" kind="empty" title={t("lockedTitle")}
            body={[business.is_withheld ? t("checkingBody") : business.status_note && t("reason", { note: business.status_note }), email && t("contactUs", { email })].filter(Boolean).join(" ")}
            action={<Link href="/business/businesses" className={buttonClasses("secondary")}>{t("title")}</Link>}
          />
        </div>
      </>
    );
  }
  const [plans, subscriptions] = await Promise.all([getPlans(), ownerRequest<SubscriptionState[]>("owner/subscriptions", locale, here)]);
  const isPrimary = subscriptions?.some((s) => s.business_id === business.id && s.is_primary);
  const managers = isPrimary ? await ownerRequest<OwnerManagers>(`owner/businesses/${id}/managers`, locale, here) : null;
  const live = business.publication_status === "PUBLISHED";
  const pending = (requests?.results ?? []).filter((r) => r.business_id === business.id && (r.status === "PENDING" || r.status === "INFO_REQUESTED"));
  return (
    <>
      <PageTitle
        title={business.name}
        note={live ? editor("live") : `${t("hiddenBody")} ${business.status_note && t("reason", { note: business.status_note })}`}
        actions={live && <Link href={`/business/${business.slug}`} className={buttonClasses("secondary")}>{t("view")}</Link>}
      />
      <BusinessEditor initial={business} employees={employees ?? []} offers={offers ?? []} offersAllowed={offersIn(plans, business.plan)} managers={managers} options={options} pending={pending.map((r) => r.field_name)} />
    </>
  );
}
