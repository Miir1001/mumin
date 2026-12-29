import type { Locale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PreviewProvider } from "@/components/business/preview-provider";
import { OriginProvider } from "@/components/discovery/origin-provider";
import { SiteHeader } from "@/components/layout/site-header";
import { SoonProvider } from "@/components/layout/soon-provider";
import { getOrigin } from "@/lib/server-origin";

export default async function PublicLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const [t, origin] = await Promise.all([getTranslations("common"), getOrigin()]);
  return (
    <OriginProvider initial={origin}>
      <SoonProvider>
        <PreviewProvider>
          <a href="#main" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t("skip")}</a>
          <SiteHeader />
          {children}
        </PreviewProvider>
      </SoonProvider>
    </OriginProvider>
  );
}
