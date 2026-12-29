"use client";

import { useTranslations } from "next-intl";
import { useState, type ComponentProps, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert, SelectField, TextArea, TextField } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";

export type QuickField = {
  name: string;
  label: string;
  hint?: string;
  /** Empty means null for "number" and for a select with an empty option. */
  type?: "text" | "tel" | "email" | "password" | "number" | "textarea" | "select" | "checkbox" | "date" | "datetime-local";
  value?: string | number | boolean | null;
  options?: { value: string; label: string }[];
  autoComplete?: string;
  maxLength?: number;
  min?: string;
  max?: string;
};

type Request = {
  method?: "POST" | "PATCH" | "DELETE";
  path: string;
  fields?: QuickField[];
  /** Sent along with the fields. */
  extra?: object;
  /** Puts the fields into one object under this name. */
  wrap?: string;
  confirm: string;
  /** Where to go afterwards. Without it the page reloads its data. */
  then?: string;
};

/** A short form whose fields a server page can describe. */
export function QuickForm({ method = "POST", path, fields = [], extra, wrap, confirm, then, onDone, onCancel }: Request & {
  onDone?: () => void; onCancel?: () => void;
}) {
  const t = useTranslations("panel");
  const router = useRouter();
  const submit = useSubmit();
  const [saved, setSaved] = useState(false);
  const [round, setRound] = useState(0);

  const run = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaved(false);
    const form = new FormData(event.currentTarget);
    const data = Object.fromEntries(fields.map(({ name, type }) => {
      const value = form.get(name);
      if (type === "checkbox") return [name, value !== null];
      return [name, value === "" && (type === "number" || type === "select") ? null : value];
    }));
    const done = await submit.run(async () => {
      await send(method, path, method === "DELETE" ? undefined : { ...extra, ...(wrap ? { [wrap]: data } : data) });
      return true;
    });
    if (!done) return;
    if (then) router.push(then);
    router.refresh();
    if (onDone) return onDone();
    setSaved(true);
    setRound(round + 1); // Passwords must not stay on the screen.
  };

  // A refusal that names no visible field still has to be shown.
  const stray = submit.error?.errors.find((e) => !fields.some((f) => f.name === e.field));
  const alert = submit.formError ?? (stray && submit.text(stray.code));
  return (
    <form id={submit.formId} onSubmit={run} onChange={() => setSaved(false)} noValidate className="grid gap-5">
      {alert && <FormAlert>{alert}</FormAlert>}
      {fields.map(({ name, label, hint, type = "text", value, options, autoComplete = "off", maxLength, min, max }) => {
        const error = submit.fieldError(name);
        if (type === "checkbox") {
          return (
            <label key={name} className="flex min-h-11 items-center gap-3">
              <input type="checkbox" name={name} defaultChecked={value === true} className="size-5 shrink-0 accent-ink" />{label}
            </label>
          );
        }
        const common = { name, label, hint, error, defaultValue: String(value ?? "") };
        if (type === "select") {
          return <SelectField key={name} {...common}>{options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</SelectField>;
        }
        if (type === "textarea") return <TextArea key={name} {...common} maxLength={maxLength} />;
        return (
          <TextField
            key={type === "password" ? `${name}${round}` : name} {...common} autoComplete={autoComplete} maxLength={maxLength} min={min} max={max}
            {...(type === "number" ? { inputMode: "decimal" as const } : { type })}
          />
        );
      })}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={submit.pending} className="!whitespace-normal">{confirm}</Button>
        {onCancel && <Button variant="secondary" onClick={onCancel}>{t("cancel")}</Button>}
        <span role="status" className="text-sm text-success-deep">{saved && t("saved")}</span>
      </div>
    </form>
  );
}

/** A button that opens a QuickForm. Without fields it is a confirmation. */
export function FormDialog({ trigger, triggerLabel, variant = "secondary", size = "sm", className, title, body, doneText, ...form }: Request & {
  trigger: ReactNode; triggerLabel?: string; title: string; body?: string;
  /** Shown in the dialog afterwards, when nothing on the page tells that it worked. */
  doneText?: string;
} & Pick<ComponentProps<typeof Button>, "variant" | "size" | "className">) {
  const [open, setOpen] = useState(false);
  const [isDone, setIsDone] = useState(false);
  const close = () => { setOpen(false); setIsDone(false); };
  return (
    <>
      <Button variant={variant} size={size} className={className} aria-label={triggerLabel} aria-haspopup="dialog" onClick={() => setOpen(true)}>{trigger}</Button>
      {open && (
        <Dialog title={title} onClose={close}>
          {isDone ? <p role="status">{doneText}</p> : (
            <>
              {body && <p className="mb-5 text-muted">{body}</p>}
              <QuickForm {...form} onDone={doneText ? () => setIsDone(true) : close} onCancel={close} />
            </>
          )}
        </Dialog>
      )}
    </>
  );
}
