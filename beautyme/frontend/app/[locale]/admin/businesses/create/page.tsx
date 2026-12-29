import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { CreateBusiness } from "@/components/admin/create-business";
import { getFilterOptions } from "@/lib/filter-options";
import { ownerRequest } from "@/lib/server-session";

type Props = PageProps<"/[locale]/admin/businesses/create">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("businesses.create") };
}

export default async function CreateBusinessPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, { categories }] = await Promise.all([
    getTranslations("admin.businesses"), getFilterOptions(locale), ownerRequest("admin/overview", locale, "/admin/businesses/create"),
  ]);
  return (
    <>
      <PageTitle title={t("create")} note={t("createBody")} />
      <div className="max-w-2xl rounded-card border border-line bg-canvas p-5 sm:p-7"><CreateBusiness categories={categories} /></div>
    </>
  );
}
