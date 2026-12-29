"use client";

import { ChevronDown } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";
import { cx } from "@/lib/cx";

const control =
  "w-full min-h-11 rounded-control border border-control bg-canvas px-3.5 text-base placeholder:text-muted hover:border-ink aria-invalid:border-error-deep";

type FieldProps = { label: string; hint?: string; error?: string };

function Field({ id, label, hint, error, children }: FieldProps & { id: string; children: ReactNode }) {
  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={id} className="text-sm font-medium">{label}</label>
      {children}
      {(error || hint) && (
        <p id={`${id}-note`} className={cx("text-sm", error ? "text-error-deep" : "text-muted")}>{error ?? hint}</p>
      )}
    </div>
  );
}

export function TextField({ label, hint, error, className, ...props }: FieldProps & ComponentProps<"input">) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error }}>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={cx(control, className)}
        {...props}
      />
    </Field>
  );
}

export function SelectField({ label, hint, error, className, children, ...props }: FieldProps & ComponentProps<"select">) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error }}>
      <span className="relative block">
        <select
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || hint ? `${id}-note` : undefined}
          className={cx(control, "appearance-none pr-10", className)}
          {...props}
        >
          {children}
        </select>
        <ChevronDown aria-hidden className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2" />
      </span>
    </Field>
  );
}

export function TextArea({ label, hint, error, className, ...props }: FieldProps & ComponentProps<"textarea">) {
  const id = useId();
  return (
    <Field {...{ id, label, hint, error }}>
      <textarea
        id={id}
        rows={5}
        aria-invalid={error ? true : undefined}
        aria-describedby={error || hint ? `${id}-note` : undefined}
        className={cx(control, "py-2.5", className)}
        {...props}
      />
    </Field>
  );
}

/** For errors that belong to the whole form. Focusable so it can be announced. */
export function FormAlert({ children }: { children: ReactNode }) {
  return <p role="alert" tabIndex={-1} className="rounded-xl bg-error-soft px-4 py-3 text-sm text-error-deep">{children}</p>;
}
