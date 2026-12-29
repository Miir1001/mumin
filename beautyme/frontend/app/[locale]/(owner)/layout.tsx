import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { setRequestLocale } from "next-intl/server";
import { getUser } from "@/lib/server-session";
import { OwnerFrame } from "@/components/dashboard/panel-frame";

export const metadata: Metadata = { robots: { index: false } };

export default async function OwnerLayout({ children, params }: LayoutProps<"/[locale]">) {
  setRequestLocale((await params).locale as Locale);
  return <OwnerFrame unread={(await getUser())?.unread ?? 0}>{children}</OwnerFrame>;
}
