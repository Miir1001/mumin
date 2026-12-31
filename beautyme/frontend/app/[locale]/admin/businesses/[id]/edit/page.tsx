import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { notFound } from "next/navigation";
import { BusinessEditor } from "@/components/editor/business-editor";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { getFilterOptions } from "@/lib/filter-options";
import { offersIn } from "@/lib/plans";
import { ownerRequest } from "@/lib/server-session";
import type { AdminBusiness } from "@/types/admin";
import type { OwnerEmployee, OwnerOffer } from "@/types/owner";

type Props = PageProps<"/[locale]/admin/businesses/[id]/edit">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("businesses.edit") };
}

export default async function AdminEditBusiness({ params }: Props) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const here = `/admin/businesses/${id}/edit`;
  const [t, business, employees, offers, options, plans] = await Promise.all([
    getTranslations("admin.businesses"),
    ownerRequest<AdminBusiness>(`owner/businesses/${id}`, locale, here),
    ownerRequest<OwnerEmployee[]>(`owner/businesses/${id}/employees`, locale, here),
    ownerRequest<OwnerOffer[]>(`owner/businesses/${id}/offers`, locale, here),
    getFilterOptions(locale), getPlans(),
  ]);
  if (!business) notFound();
  return (
    <>
      <PageTitle title={business.name} actions={<Link href={`/admin/businesses/${id}`} className={buttonClasses("secondary")}>{t("overview")}</Link>} />
      <BusinessEditor initial={business} employees={employees ?? []} offers={offers ?? []} offersAllowed={offersIn(plans, business.plan)} options={options} asAdmin />
    </>
  );
}
