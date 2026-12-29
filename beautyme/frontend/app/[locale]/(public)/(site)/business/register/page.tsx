import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountCard } from "@/components/account/account-card";
import { RegisterForm } from "@/components/account/account-forms";
import { Link } from "@/i18n/navigation";

type Props = PageProps<"/[locale]/business/register">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "account" });
  return { title: t("registerTitle") };
}

export default async function Page() {
  const t = await getTranslations("account");
  return (
    <AccountCard
      title={t("registerTitle")}
      body={t("registerBody")}
      footer={<>{t("haveAccount")} <Link href="/login">{t("signIn")}</Link></>}
    >
      <RegisterForm />
    </AccountCard>
  );
}
