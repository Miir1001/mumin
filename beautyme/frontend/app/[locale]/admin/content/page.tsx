import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { HomepageEditor } from "@/components/admin/homepage-editor";
import { ownerRequest } from "@/lib/server-session";
import type { AdminHomepage } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/content">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.content") };
}

export default async function AdminContent({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, data] = await Promise.all([getTranslations("admin"), ownerRequest<AdminHomepage>("admin/settings/homepage", locale, "/admin/content")]);
  if (!data) throw new Error("The homepage settings are missing");
  return (
    <>
      <PageTitle title={t("nav.content")} note={t("items.delay")} />
      <HomepageEditor initial={data} />
    </>
  );
}
