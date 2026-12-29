"use client";

import { useTranslations } from "next-intl";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import { useRouter } from "@/i18n/navigation";

export function RetryButton() {
  const t = useTranslations("errors");
  const router = useRouter();
  const [pending, start] = useTransition();
  return <Button variant="secondary" disabled={pending} onClick={() => start(() => router.refresh())}>{t("retry")}</Button>;
}
