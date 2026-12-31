"use client";

import { Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";

export function DeleteDraft({ id, name }: { id: number; name: string }) {
  const t = useTranslations("owner");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const { pending, formError, run } = useSubmit();
  const remove = async () => {
    const done = await run(async () => { await send("DELETE", `owner/businesses/${id}`); return true; });
    if (!done) return;
    setOpen(false);
    router.refresh();
  };
  return (
    <>
      <Button variant="ghost" aria-label={t("deleteLabel", { name })} aria-haspopup="dialog" className="px-3" onClick={() => setOpen(true)}><Trash2 aria-hidden className="size-4.5" /></Button>
      {open && (
        <Dialog title={t("deleteTitle", { name })} onClose={() => setOpen(false)}>
          <p className="text-muted">{t("deleteBody")}</p>
          {formError && <div className="mt-4"><FormAlert>{formError}</FormAlert></div>}
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setOpen(false)}>{t("keep")}</Button>
            <Button disabled={pending} onClick={remove}>{t("delete")}</Button>
          </div>
        </Dialog>
      )}
    </>
  );
}
