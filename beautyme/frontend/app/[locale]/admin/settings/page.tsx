import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { QuickForm } from "@/components/dashboard/quick-form";
import { formatPhone } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";
import type { Platform } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/settings">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.settings") };
}

export default async function AdminSettings({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, account, data] = await Promise.all([
    getTranslations("admin"), getTranslations("account"), ownerRequest<Platform>("admin/settings/platform", locale, "/admin/settings"),
  ]);
  const card = "rounded-card border border-line bg-canvas p-5 sm:p-7";
  const form = { method: "PATCH" as const, path: "admin/settings/platform", confirm: t("save") };
  return (
    <>
      <PageTitle title={t("nav.settings")} note={t("items.delay")} />
      <div className="grid max-w-2xl gap-6">
        <section className={card}>
          <h2 className="mb-5 text-xl font-semibold">{t("settings.contacts")}</h2>
          <QuickForm {...form} fields={[
            { name: "contact_email", label: t("settings.contact_email"), type: "email", value: data?.contact_email },
            { name: "support_phone", label: t("settings.support_phone"), type: "tel", value: formatPhone(data?.support_phone ?? "") },
          ]} />
        </section>
        <section className={card}>
          <h2 className="text-xl font-semibold">{t("settings.rules")}</h2>
          <p className="mt-1 mb-5 text-muted">{t("settings.rulesBody")}</p>
          <QuickForm {...form} fields={[
            { name: "min_description", label: t("settings.min_description"), type: "number", value: data?.min_description },
            { name: "min_photos", label: t("settings.min_photos"), type: "number", value: data?.min_photos },
          ]} />
        </section>
        <section className={card}>
          <h2 className="text-xl font-semibold">{account("changePassword")}</h2>
          <p className="mt-1 mb-5 text-muted">{account("passwordBody")}</p>
          <QuickForm path="auth/account/password" confirm={account("changePassword")} fields={[
            { name: "current", label: account("current"), type: "password", autoComplete: "current-password", maxLength: 128 },
            { name: "password", label: account("newOne"), hint: account("passwordHint"), type: "password", autoComplete: "new-password", maxLength: 128 },
          ]} />
        </section>
      </div>
    </>
  );
}
