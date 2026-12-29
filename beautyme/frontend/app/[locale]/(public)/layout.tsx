import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PreviewProvider } from "@/components/business/preview-provider";
import { OriginProvider } from "@/components/discovery/origin-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { getOrigin } from "@/lib/server-origin";
import { looksSignedIn } from "@/lib/server-session";

export default async function PublicLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, origin, signedIn] = await Promise.all([getTranslations("common"), getOrigin(), looksSignedIn()]);
  return (
    <OriginProvider initial={origin}>
      <PreviewProvider>
        <a href="#main" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t("skip")}</a>
        <SiteHeader signedIn={signedIn} />
        {children}
      </PreviewProvider>
    </OriginProvider>
  );
}
