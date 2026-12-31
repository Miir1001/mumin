import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LogoutButton } from "@/components/account/logout-button";
import { AccountMenu } from "@/components/account/account-menu";
import { getUser } from "@/lib/server-session";

export const metadata: Metadata = { robots: { index: false } };

/** Only a frame. Each page below asks the API, which sends strangers to the login page. */
export default async function AccountLayout({ children, params }: LayoutProps<"/[locale]/account">) {
  const [t, user] = await Promise.all([getTranslations({ locale: (await params).locale as Locale, namespace: "customer" }), getUser()]);
  return (
    <div className="shell py-8 lg:py-12">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 text-lg break-words text-muted">{user && t("hello", { name: user.full_name })}</p>
        {user && <LogoutButton />}
      </div>
      <AccountMenu unread={user?.unread ?? 0} />
      {children}
    </div>
  );
}
