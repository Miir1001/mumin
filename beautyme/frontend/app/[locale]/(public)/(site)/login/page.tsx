import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountCard } from "@/components/account/account-card";
import { LoginForm } from "@/components/account/account-forms";
import { Link } from "@/i18n/navigation";
import { safeNext } from "@/lib/safe-next";

type Props = PageProps<"/[locale]/login">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "account" });
  return { title: t("loginTitle"), robots: { index: false } };
}

export default async function Page({ searchParams }: Props) {
  const t = await getTranslations("account");
  return (
    <AccountCard
      title={t("loginTitle")}
      body={t("loginBody")}
      footer={<>{t("noAccount")} <Link href="/business/register">{t("createAccount")}</Link></>}
    >
      <LoginForm next={safeNext((await searchParams).next)} />
    </AccountCard>
  );
}
