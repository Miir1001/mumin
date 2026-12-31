"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import type { useSubmit } from "@/lib/use-submit";

export type CodeSent = { resend_after: number; test_mode: boolean; test_code?: string };

/** Second half of registration and password reset: the code from the SMS. */
export function CodeForm({ phone, sent, submit, action, onCode, onResend, onBack, children }: {
  phone: string;
  sent: CodeSent;
  submit: ReturnType<typeof useSubmit>;
  action: string;
  onCode: (code: string) => void;
  onResend: () => void;
  onBack: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("account");
  const [left, setLeft] = useState(sent.resend_after);
  const [seen, setSeen] = useState(sent);
  if (seen !== sent) {
    setSeen(sent);
    setLeft(sent.resend_after);
  }
  const waiting = left > 0;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [waiting]);

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    onCode(String(new FormData(event.currentTarget).get("code")));
  };
  return (
    <form id={submit.formId} onSubmit={send} noValidate className="grid gap-5">
      <p role="status" className="text-muted">{t("codeSent", { phone })}</p>
      {sent.test_mode && <p className="rounded-xl bg-warning-soft px-4 py-3 text-sm text-warning-deep">{sent.test_code ? t("testCode", { code: sent.test_code }) : t("testMode")}</p>}
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <TextField
        name="code" label={t("code")} error={submit.fieldError("code")} autoFocus required
        inputMode="numeric" autoComplete="one-time-code" maxLength={6} className="max-w-44 text-xl tracking-[0.3em] tabular-nums"
      />
      {children}
      <Button type="submit" size="lg" disabled={submit.pending}>{action}</Button>
      <div className="flex flex-wrap justify-between gap-2">
        <Button variant="ghost" onClick={onBack}>{t("changeDetails")}</Button>
        <Button variant="ghost" disabled={waiting || submit.pending} onClick={onResend}>
          {waiting ? t("resendIn", { seconds: left }) : t("resend")}
        </Button>
      </div>
    </form>
  );
}
