import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PreviewProvider } from "@/components/business/preview-provider";
import { OriginProvider } from "@/components/discovery/origin-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { getPlace } from "@/lib/server-place";
import { FavoritesProvider } from "@/components/favorites/favorites-provider";
import { getUser } from "@/lib/server-session";

export default async function PublicLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, { origin, city, cities }, user] = await Promise.all([getTranslations("common"), getPlace(locale as Locale), getUser()]);
  return (
    <OriginProvider initial={origin} city={city.slug} cities={cities}>
      <FavoritesProvider access={user === null ? "guest" : user.role === "SUPER_ADMIN" ? "none" : "member"}><PreviewProvider>
        <a href="#main" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t("skip")}</a>
        <SiteHeader user={user && { role: user.role, unread: user.unread }} />
        {children}
      </PreviewProvider></FavoritesProvider>
    </OriginProvider>
  );
}
