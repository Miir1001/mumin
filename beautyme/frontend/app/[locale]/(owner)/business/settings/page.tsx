import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { QuickForm } from "@/components/dashboard/quick-form";
import { formatPhone } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";

type Props = PageProps<"/[locale]/business/settings">;
type Session = { user: { full_name: string; phone_number: string; email: string } | null };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "account" });
  return { title: t("settings") };
}

export default async function OwnerSettings({ params }: Props) {
  const locale = (await params).locale as Locale;
  const here = "/business/settings";
  // The session endpoint also answers strangers, so the list decides who may stay.
  const [t, panel, session] = await Promise.all([
    getTranslations("account"), getTranslations("panel"),
    ownerRequest<Session>("auth/session", locale, here), ownerRequest("owner/businesses", locale, here),
  ]);
  const user = session?.user;
  return (
    <>
      <PageTitle title={t("settings")} />
      <div className="grid max-w-2xl gap-6">
        <section className="rounded-card border border-line bg-canvas p-5 sm:p-7">
          <h2 className="text-xl font-semibold">{t("details")}</h2>
          <p className="mt-1 mb-5 text-muted">{t("signInPhone", { phone: formatPhone(user?.phone_number ?? "") })}</p>
          <QuickForm
            method="PATCH" path="auth/account" confirm={panel("save")}
            fields={[
              { name: "full_name", label: t("fullName"), value: user?.full_name, autoComplete: "name", maxLength: 120 },
              { name: "email", label: t("email"), type: "email", value: user?.email, autoComplete: "email" },
            ]}
          />
        </section>
        <section className="rounded-card border border-line bg-canvas p-5 sm:p-7">
          <h2 className="text-xl font-semibold">{t("changePassword")}</h2>
          <p className="mt-1 mb-5 text-muted">{t("passwordBody")}</p>
          <QuickForm
            path="auth/account/password" confirm={t("changePassword")}
            fields={[
              { name: "current", label: t("current"), type: "password", autoComplete: "current-password", maxLength: 128 },
              { name: "password", label: t("newOne"), hint: t("passwordHint"), type: "password", autoComplete: "new-password", maxLength: 128 },
            ]}
          />
        </section>
      </div>
    </>
  );
}
