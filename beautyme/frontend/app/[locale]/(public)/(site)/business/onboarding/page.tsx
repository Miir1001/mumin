import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { Wizard } from "@/components/onboarding/wizard";
import { getFilterOptions } from "@/lib/filter-options";
import { ownerRequest } from "@/lib/server-session";

type Props = PageProps<"/[locale]/business/onboarding">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "onboarding" });
  return { title: t("title"), robots: { index: false } };
}

/** A new listing. The draft is created when the first step is saved. */
export default async function NewBusiness({ params }: Props) {
  const locale = (await params).locale as Locale;
  await ownerRequest("owner/businesses", locale, "/business/onboarding");
  return <Wizard initial={null} ownerPhone="" options={await getFilterOptions(locale)} />;
}
