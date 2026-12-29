"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  const t = useTranslations("errors");
  return (
    <main className="grid min-h-dvh place-items-center">
      <StateMessage headingLevel="h1" kind="error" title={t("title")} body={t("body")} action={<Button onClick={reset}>{t("retry")}</Button>} />
    </main>
  );
}
