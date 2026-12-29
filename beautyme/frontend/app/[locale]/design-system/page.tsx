import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { DesignSystem } from "./design-system";

export const metadata: Metadata = { title: "Design system", robots: { index: false, follow: false } };

export default async function DesignSystemPage({ params }: PageProps<"/[locale]/design-system">) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <DesignSystem />;
}
