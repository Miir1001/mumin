import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { AccountCard } from "@/components/account/account-card";
import { LoginForm } from "@/components/account/account-forms";
import { Logo } from "@/components/layout/logo";
import { Link, redirect } from "@/i18n/navigation";
import { homeFor, safeNext } from "@/lib/safe-next";
import { getUser } from "@/lib/server-session";

type Props = PageProps<"/[locale]/admin/login">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "account" });
  return { title: t("adminTitle"), robots: { index: false, follow: false } };
}

/** The same login as everyone's; the API decides who the Super Admin is. */
export default async function Page({ params, searchParams }: Props) {
  const [{ locale }, query, t, user] = await Promise.all([params, searchParams, getTranslations("account"), getUser()]);
  const next = safeNext(query.next);
  if (user?.role === "SUPER_ADMIN") redirect({ href: homeFor(user.role, next), locale: locale as Locale });
  return (
    <main id="main" className="min-h-dvh bg-surface pt-10 sm:pt-16">
      <div className="flex justify-center"><Logo /></div>
      <AccountCard title={t("adminTitle")} body={t("adminBody")} footer={<Link href="/">{t("backToSite")}</Link>}>
        <LoginForm next={next} admin />
      </AccountCard>
    </main>
  );
}
