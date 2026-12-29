import { getTranslations, setRequestLocale } from "next-intl/server";
import type { Locale } from "next-intl";
import { PreviewProvider } from "@/components/business/preview-provider";
import { OriginProvider } from "@/components/home/origin-provider";
import { SiteFooter } from "@/components/layout/site-footer";
import { SiteHeader } from "@/components/layout/site-header";
import { SoonProvider } from "@/components/layout/soon-provider";

export default async function PublicLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  const t = await getTranslations("common");
  return (
    <OriginProvider>
      <SoonProvider>
        <PreviewProvider>
          <a href="#main" className="sr-only z-50 rounded-control bg-ink px-4 py-3 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3">{t("skip")}</a>
          <SiteHeader />
          <main id="main">{children}</main>
          <SiteFooter />
        </PreviewProvider>
      </SoonProvider>
    </OriginProvider>
  );
}
