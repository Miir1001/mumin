import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { NoticeList } from "@/components/account/notice-list";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { firstValues } from "@/lib/server-session";

type Props = PageProps<"/[locale]/business/notifications">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "notices" });
  return { title: t("title") };
}

export default async function OwnerNotifications({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const [t, { page }] = await Promise.all([getTranslations("notices"), firstValues(searchParams)]);
  return (
    <div className="max-w-3xl">
      <PageTitle title={t("title")} />
      <NoticeList locale={locale} path="/business/notifications" page={page} />
    </div>
  );
}
