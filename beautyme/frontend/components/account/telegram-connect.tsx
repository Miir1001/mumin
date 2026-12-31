"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";

/** The link to the bot is personal and short-lived, so it is made on request. */
export function TelegramConnect() {
  const t = useTranslations("account");
  const submit = useSubmit();
  const [url, setUrl] = useState("");
  if (url) return <a href={url} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary")}>Telegram</a>;
  return (
    <>
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <Button variant="secondary" disabled={submit.pending} onClick={async () => {
        const result = await submit.run(() => send<{ url: string }>("POST", "notifications/telegram"));
        if (result) setUrl(result.url);
      }}>{t("telegramConnect")}</Button>
    </>
  );
}
