import { useTranslations } from "next-intl";
import { createContext, useContext, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import type { useSubmit } from "@/lib/use-submit";

/** The editor reuses the steps with its own button text. */
export const StepAction = createContext<string | null>(null);

/** Steps that a refusal can name as a whole. */
const STEPS = ["identity", "contact", "hours"];

export function StepForm({ submit, onSubmit, children }: {
  submit: ReturnType<typeof useSubmit>; onSubmit: (data: Record<string, string>) => void; children: ReactNode;
}) {
  const t = useTranslations("onboarding");
  const action = useContext(StepAction);
  const refusal = submit.formError ?? STEPS.map(submit.fieldError).find(Boolean);
  return (
    <form
      id={submit.formId}
      noValidate
      className="grid gap-6"
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>);
      }}
    >
      {refusal && <FormAlert>{refusal}</FormAlert>}
      {children}
      <Button type="submit" size="lg" disabled={submit.pending} className="sm:justify-self-start">{action ?? t("next")}</Button>
    </form>
  );
}
