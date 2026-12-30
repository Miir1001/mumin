"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { CodeForm, type CodeSent } from "@/components/account/code-form";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { Link, useRouter } from "@/i18n/navigation";
import { RequestError, send } from "@/lib/browser-api";
import { homeFor } from "@/lib/safe-next";
import { useSubmit } from "@/lib/use-submit";

type Submit = ReturnType<typeof useSubmit>;

function useEnter() {
  const router = useRouter();
  return (path: string) => {
    router.push(path);
    router.refresh(); // The header must notice the new session.
  };
}

function PhoneInput({ submit, hint, value, onChange }: { submit: Submit; hint?: string; value: string; onChange: (value: string) => void }) {
  const t = useTranslations("account");
  return <TextField name="phone" type="tel" autoComplete="tel" required label={t("phone")} hint={hint} placeholder="+998 90 123 45 67" value={value} onChange={(e) => onChange(e.target.value)} error={submit.fieldError("phone")} />;
}

function NewPassword({ submit, value, onChange }: { submit: Submit; value: string; onChange: (value: string) => void }) {
  const t = useTranslations("account");
  return <TextField name="password" type="password" autoComplete="new-password" required maxLength={128} label={t("newPassword")} hint={t("passwordHint")} value={value} onChange={(e) => onChange(e.target.value)} error={submit.fieldError("password")} />;
}

export function LoginForm({ next, admin = false }: { next: string; admin?: boolean }) {
  const t = useTranslations("account");
  const submit = useSubmit();
  const enter = useEnter();
  const [phone, setPhone] = useState("");
  // Only the Super Admin is ever asked for this.
  const [needsCode, setNeedsCode] = useState(false);
  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const result = await submit.run(async () => {
      try {
        return await send<{ user: { role: string } }>("POST", "auth/login", data);
      } catch (error) {
        if (error instanceof RequestError && error.errors.some((e) => e.field === "otp")) setNeedsCode(true);
        throw error;
      }
    });
    if (result) enter(homeFor(result.user.role, next));
  };
  return (
    <form id={submit.formId} onSubmit={login} noValidate className="grid gap-5">
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <PhoneInput submit={submit} value={phone} onChange={setPhone} />
      <TextField name="password" type="password" autoComplete="current-password" required label={t("password")} error={submit.fieldError("password")} />
      {needsCode && <TextField name="otp" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required label={t("otp")} error={submit.fieldError("otp")} />}
      <Button type="submit" size="lg" disabled={submit.pending}>{t("signIn")}</Button>
      {!admin && <Link href="/password-reset" className="justify-self-center text-sm font-medium underline underline-offset-4">{t("forgot")}</Link>}
    </form>
  );
}

/** Details, then the SMS code. No account exists until the code is right. */
export function RegisterForm({ customer, next = "/business/onboarding" }: { customer?: boolean; next?: string }) {
  const t = useTranslations("account");
  const enter = useEnter();
  const submit = useSubmit();
  const language = useLocale();
  const [details, setDetails] = useState({ full_name: "", phone: "", password: "" });
  const [confirmation, setConfirmation] = useState("");
  const [sent, setSent] = useState<CodeSent | null>(null);

  const request = async () => {
    if (details.password !== confirmation) {
      return submit.setError(new RequestError(400, "invalid", [{ field: "confirmation", code: "password_mismatch" }]));
    }
    const result = await submit.run(() => send<CodeSent>("POST", "auth/register/code", { ...details, language }));
    if (result) setSent(result);
  };
  const finish = async (code: string) => {
    const result = await submit.run(async () => {
      try {
        return await send<{ user: { role: string } }>("POST", customer ? "auth/register/customer" : "auth/register", { ...details, language, code });
      } catch (error) {
        // Problems with the details can only be fixed on the first screen.
        if (error instanceof RequestError && error.errors.some((e) => e.field !== "code")) setSent(null);
        throw error;
      }
    });
    if (result) enter(homeFor(result.user.role, next));
  };

  if (sent) {
    return (
      <CodeForm
        phone={details.phone} sent={sent} submit={submit} action={t("createAccount")}
        onCode={finish} onResend={request} onBack={() => { submit.setError(null); setSent(null); }}
      />
    );
  }
  return (
    <form id={submit.formId} noValidate className="grid gap-5" onSubmit={(event) => { event.preventDefault(); request(); }}>
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <TextField name="full_name" autoComplete="name" required maxLength={120} label={t("fullName")} value={details.full_name} onChange={(e) => setDetails({ ...details, full_name: e.target.value })} error={submit.fieldError("full_name")} />
      <PhoneInput submit={submit} hint={t("phoneHint")} value={details.phone} onChange={(phone) => setDetails({ ...details, phone })} />
      <NewPassword submit={submit} value={details.password} onChange={(password) => setDetails({ ...details, password })} />
      <TextField name="confirmation" type="password" autoComplete="new-password" required label={t("confirmPassword")} value={confirmation} onChange={(e) => setConfirmation(e.target.value)} error={submit.fieldError("confirmation")} />
      <Button type="submit" size="lg" disabled={submit.pending}>{t("sendCode")}</Button>
    </form>
  );
}

export function PasswordResetForm() {
  const t = useTranslations("account");
  const enter = useEnter();
  const submit = useSubmit();
  const locale = useLocale();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState<CodeSent | null>(null);
  const [password, setPassword] = useState("");

  const request = async () => {
    const result = await submit.run(() => send<CodeSent>("POST", "auth/password/code", { phone, language: locale }));
    if (result) setSent(result);
  };
  if (!sent) {
    return (
      <form id={submit.formId} noValidate className="grid gap-5" onSubmit={(event) => { event.preventDefault(); request(); }}>
        {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
        <PhoneInput submit={submit} value={phone} onChange={setPhone} />
        <Button type="submit" size="lg" disabled={submit.pending}>{t("sendCode")}</Button>
      </form>
    );
  }
  return (
    <CodeForm
      phone={phone} sent={sent} submit={submit} action={t("savePassword")}
      onCode={async (code) => {
        const result = await submit.run(() => send<{ user: { role: string } }>("POST", "auth/password", { phone, password, code }));
        if (result) enter(homeFor(result.user.role));
      }}
      onResend={request}
      onBack={() => { submit.setError(null); setSent(null); }}
    >
      <NewPassword submit={submit} value={password} onChange={setPassword} />
    </CodeForm>
  );
}
