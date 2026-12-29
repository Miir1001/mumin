import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { Wizard } from "@/components/onboarding/wizard";
import { redirect } from "@/i18n/navigation";
import { getFilterOptions } from "@/lib/filter-options";
import { ownerRequest } from "@/lib/server-session";
import type { OwnerBusiness } from "@/types/owner";

type Props = PageProps<"/[locale]/business/onboarding/[id]">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "onboarding" });
  return { title: t("title"), robots: { index: false } };
}

export default async function EditDraft({ params }: Props) {
  const { locale: raw, id } = await params;
  const locale = raw as Locale;
  if (!/^\d{1,9}$/.test(id)) notFound();
  const here = `/business/onboarding/${id}`;
  const [business, session, options] = await Promise.all([
    ownerRequest<OwnerBusiness>(`owner/businesses/${id}`, locale, here),
    ownerRequest<{ user: { phone_number: string } | null }>("auth/session", locale, here),
    getFilterOptions(locale),
  ]);
  if (!business) notFound();
  if (business.publication_status !== "DRAFT") return redirect({ href: `/business/businesses/${id}/edit`, locale });
  return <Wizard initial={business} ownerPhone={session?.user?.phone_number ?? ""} options={options} />;
}
