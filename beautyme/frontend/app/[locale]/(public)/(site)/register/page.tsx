import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountCard } from "@/components/account/account-card";
import { RegisterForm } from "@/components/account/account-forms";
import { Link } from "@/i18n/navigation";
import { safeNext, withNext } from "@/lib/safe-next";

type Props = PageProps<"/[locale]/register">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "account" });
  return { title: t("customerTitle"), robots: { index: false } };
}

export default async function Page({ searchParams }: Props) {
  const t = await getTranslations("account");
  const next = safeNext((await searchParams).next);
  return (
    <AccountCard
      title={t("customerTitle")}
      body={t("customerBody")}
      footer={<>{t("haveAccount")} <Link href={next ? withNext("/login", next) : "/login"}>{t("signIn")}</Link><br /><Link href="/business/register">{t("ownerLink")}</Link></>}
    >
      <RegisterForm customer next={next} />
    </AccountCard>
  );
}
