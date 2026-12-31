import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountSettings } from "@/components/account/account-settings";

type Props = PageProps<"/[locale]/account/profile">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "customer" });
  return { title: t("profile") };
}

export default async function CustomerProfile({ params }: Props) {
  const locale = (await params).locale as Locale;
  const t = await getTranslations("customer");
  return (
    <>
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.03em]">{t("profile")}</h1>
      <div className="grid max-w-2xl gap-6"><AccountSettings locale={locale} here="/account/profile" /></div>
    </>
  );
}
