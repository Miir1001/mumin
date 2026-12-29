import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { NoticeList } from "@/components/account/notice-list";
import { firstValues } from "@/lib/server-session";

type Props = PageProps<"/[locale]/account/notifications">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "notices" });
  return { title: t("title") };
}

export default async function CustomerNotifications({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const [t, { page }] = await Promise.all([getTranslations("notices"), firstValues(searchParams)]);
  return (
    <div className="max-w-3xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.03em]">{t("title")}</h1>
      <NoticeList locale={locale} path="/account/notifications" page={page} />
    </div>
  );
}
