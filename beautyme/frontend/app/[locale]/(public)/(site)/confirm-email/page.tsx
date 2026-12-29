import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountCard } from "@/components/account/account-card";
import { QuickForm } from "@/components/dashboard/quick-form";
import { Link } from "@/i18n/navigation";
import { settingsFor } from "@/lib/safe-next";
import { firstValues, getUser } from "@/lib/server-session";

type Props = PageProps<"/[locale]/confirm-email">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "account" });
  return { title: t("confirmEmailTitle") };
}

/** A button, not an automatic request: mail programs open links on their own. */
export default async function ConfirmEmail({ searchParams }: Props) {
  const [t, { token }, user] = await Promise.all([getTranslations("account"), firstValues(searchParams), getUser()]);
  return (
    <AccountCard title={t("confirmEmailTitle")} body={t("confirmEmailBody")} footer={<Link href={settingsFor(user?.role ?? "")}>{t(user ? "toSettings" : "signIn")}</Link>}>
      <QuickForm path="auth/email/confirm" extra={{ token }} confirm={t("confirmEmail")} />
    </AccountCard>
  );
}
