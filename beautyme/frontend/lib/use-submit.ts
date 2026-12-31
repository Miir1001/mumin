"use client";

import { useTranslations } from "next-intl";
import { useEffect, useId, useState } from "react";
import { RequestError } from "@/lib/browser-api";

/** API codes that mean the same to a person. */
const SAME_AS: Record<string, string> = {
  blank: "required", null: "required", empty: "required", max_string_length: "max_length",
  password_entirely_numeric: "password_too_common", permission_denied: "not_authenticated",
};

/** Runs a request and turns its errors into translated text per field. */
export function useSubmit() {
  const t = useTranslations("formErrors");
  const missing = useTranslations("onboarding.missing");
  const [error, setError] = useState<RequestError | null>(null);
  const [pending, setPending] = useState(false);
  const formId = useId();

  // Take keyboard and screen-reader users to the first problem.
  useEffect(() => {
    if (error) document.getElementById(formId)?.querySelector<HTMLElement>("[aria-invalid=true], [role=alert]")?.focus();
  }, [error, formId]);

  const text = (given: string) => {
    const code = SAME_AS[given] ?? given;
    if (code === "throttled" || code === "code_too_soon" || code === "code_limit") {
      return t("wait", { minutes: Math.max(1, Math.ceil((error?.retryAfter ?? 60) / 60)) });
    }
    // A public listing must stay complete, so an edit can be refused for a gap too.
    if (missing.has(code as never)) return missing(code as "phone_missing");
    return t(t.has(code as never) ? (code as "invalid") : "invalid");
  };

  return {
    formId,
    error,
    pending,
    setError,
    text,
    /** The message for one field, if it was refused. */
    fieldError: (field: string) => {
      const found = error?.errors.find((e) => e.field === field);
      return found && text(found.code);
    },
    /** The message for the form as a whole, when no field is to blame. */
    formError: error && error.errors.length === 0 ? text(error.code) : null,
    run: async <T>(request: () => Promise<T>): Promise<T | undefined> => {
      setPending(true);
      setError(null);
      try {
        return await request();
      } catch (caught) {
        if (!(caught instanceof RequestError)) throw caught;
        setError(caught);
      } finally {
        setPending(false);
      }
    },
  };
}
