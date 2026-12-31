import type { Metadata, Viewport } from "next";
import { hasLocale, NextIntlClientProvider, type Messages } from "next-intl";
import { getMessages, getTranslations, setRequestLocale } from "next-intl/server";
import { Onest } from "next/font/google";
import { notFound } from "next/navigation";
import { routing } from "@/i18n/routing";
import "../globals.css";

// Onest covers Cyrillic and the Uzbek letters oʻ, gʻ and ʼ, which Inter-style
// alternatives such as Manrope lack.
const onest = Onest({ subsets: ["latin", "latin-ext", "cyrillic"], variable: "--font-onest" });

export const viewport: Viewport = { themeColor: "#ffffff" };

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) return {};
  const t = await getTranslations({ locale, namespace: "meta" });
  return {
    metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"),
    title: { default: t("title"), template: "%s | BeautyMe" },
    description: t("description"),
    openGraph: { title: t("title"), description: t("description"), siteName: "BeautyMe", locale, type: "website" },
  };
}

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  // The panel adds its own texts, so visitors do not download them.
  const messages: Partial<Messages> = { ...await getMessages() };
  delete messages.admin;
  return (
    <html lang={locale} className={onest.variable} data-scroll-behavior="smooth">
      <body className="font-sans antialiased">
        <svg aria-hidden width="0" height="0" className="absolute">
          <clipPath id="arch" clipPathUnits="objectBoundingBox">
            <path d="M0 1V.3C0 .15.3.1.5 0 .7.1 1 .15 1 .3V1Z" />
          </clipPath>
        </svg>
        <NextIntlClientProvider messages={messages}>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}
