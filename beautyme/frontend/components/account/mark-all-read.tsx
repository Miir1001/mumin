"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";

export function MarkAllRead() {
  const t = useTranslations("notices");
  const router = useRouter();
  const submit = useSubmit();
  return (
    <div className="mb-4 grid justify-items-start gap-3">
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <Button variant="secondary" size="sm" disabled={submit.pending} onClick={async () => {
        if (await submit.run(async () => { await send("POST", "notifications"); return true; })) router.refresh();
      }}>{t("readAll")}</Button>
    </div>
  );
}
