import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import type { useSubmit } from "@/lib/use-submit";

export function StepForm({ submit, onSubmit, children }: {
  submit: ReturnType<typeof useSubmit>; onSubmit: (data: Record<string, string>) => void; children: ReactNode;
}) {
  const t = useTranslations("onboarding");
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
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      {children}
      <Button type="submit" size="lg" disabled={submit.pending} className="sm:justify-self-start">{t("next")}</Button>
    </form>
  );
}
