import type { Metadata } from "next";
import { NextIntlClientProvider, type Locale } from "next-intl";
import { getMessages, setRequestLocale } from "next-intl/server";
import { getUser } from "@/lib/server-session";
import { AdminFrame } from "@/components/dashboard/panel-frame";

export const metadata: Metadata = { robots: { index: false, follow: false } };

/** Only a frame. Every page below asks the API, which decides who the Super Admin is. */
export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  setRequestLocale((await params).locale as Locale);
  return <NextIntlClientProvider messages={await getMessages()}><AdminFrame unread={(await getUser())?.unread ?? 0}>{children}</AdminFrame></NextIntlClientProvider>;
}
