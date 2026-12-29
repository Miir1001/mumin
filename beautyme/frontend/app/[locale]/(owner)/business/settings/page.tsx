import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { AccountSettings } from "@/components/account/account-settings";
import { ownerRequest } from "@/lib/server-session";

type Props = PageProps<"/[locale]/business/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "account" });
  return { title: t("settings") };
}

export default async function OwnerSettings({ params }: Props) {
  const locale = (await params).locale as Locale;
  const here = "/business/settings";
  const [t] = await Promise.all([getTranslations("account"), ownerRequest("owner/businesses", locale, here)]);
  return (
    <>
      <PageTitle title={t("settings")} />
      <div className="grid max-w-2xl gap-6"><AccountSettings locale={locale} here={here} /></div>
    </>
  );
}
