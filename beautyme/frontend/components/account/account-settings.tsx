import { getTranslations } from "next-intl/server";
import type { Locale } from "next-intl";
import { FormDialog, QuickForm } from "@/components/dashboard/quick-form";
import { TelegramConnect } from "@/components/account/telegram-connect";
import { LANGUAGES } from "@/lib/languages";
import { formatPhone } from "@/lib/format";
import { getUser, ownerRequest } from "@/lib/server-session";

/** Details, messages and password. The same for customers, owners and the Super Admin. */
export async function AccountSettings({ locale, here }: { locale: Locale; here: string }) {
  const [t, panel, user, telegram] = await Promise.all([
    getTranslations("account"), getTranslations("panel"), getUser(), ownerRequest<{ available: boolean }>("notifications/telegram", locale, here),
  ]);
  if (!user) return null;
  const card = "rounded-card border border-line bg-canvas p-5 sm:p-7";
  const account = { method: "PATCH" as const, path: "auth/account", confirm: panel("save") };
  return (
    <>
      <section className={card}>
        <h2 className="text-xl font-semibold">{t("details")}</h2>
        <p className="mt-1 mb-5 text-muted">{t("signInPhone", { phone: formatPhone(user.phone_number) })}</p>
        <QuickForm {...account} fields={[
          { name: "full_name", label: t("fullName"), value: user.full_name, autoComplete: "name", maxLength: 120 },
          { name: "email", label: t("email"), type: "email", value: user.email, autoComplete: "email" },
        ]} />
        {user.email && (
          <div className="mt-5 grid justify-items-start gap-3 border-t border-line pt-5">
            <p className="break-words">{t(user.email_verified ? "emailConfirmed" : "emailWaiting", { email: user.email })}</p>
            {!user.email_verified && <FormDialog trigger={t("emailSend")} title={t("emailSend")} body={user.email} path="auth/email" confirm={t("emailSend")} doneText={t("emailSent")} />}
          </div>
        )}
      </section>
      <section className={card}>
        <h2 className="text-xl font-semibold">{t("messages")}</h2>
        <p className="mt-1 mb-5 text-muted">{t("messagesBody")}</p>
        <QuickForm {...account} fields={[
          { name: "language", label: t("language"), type: "select", value: user.language, options: Object.entries(LANGUAGES).map(([value, label]) => ({ value, label })) },
          { name: "notify_sms", label: t("notify_sms"), type: "checkbox", value: user.notify_sms },
          { name: "notify_email", label: t("notify_email"), type: "checkbox", value: user.notify_email },
        ]} />
        {(telegram?.available || user.telegram_connected) && (
          <div className="mt-5 grid justify-items-start gap-3 border-t border-line pt-5">
            <p>{t(user.telegram_connected ? "telegramOn" : "telegramOff")}</p>
            {user.telegram_connected
              ? <FormDialog trigger={t("telegramDisconnect")} title={t("telegramDisconnect")} method="DELETE" path="notifications/telegram" confirm={t("telegramDisconnect")} />
              : <TelegramConnect />}
          </div>
        )}
      </section>
      <section className={card}>
        <h2 className="text-xl font-semibold">{t("changePassword")}</h2>
        <p className="mt-1 mb-5 text-muted">{t("passwordBody")}</p>
        <QuickForm path="auth/account/password" confirm={t("changePassword")} fields={[
          { name: "current", label: t("current"), type: "password", autoComplete: "current-password", maxLength: 128 },
          { name: "password", label: t("newOne"), hint: t("passwordHint"), type: "password", autoComplete: "new-password", maxLength: 128 },
        ]} />
      </section>
    </>
  );
}
