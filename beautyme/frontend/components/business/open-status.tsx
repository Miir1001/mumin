"use client";

import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";
import { isOpenAt } from "@/lib/hours";
import { useNow } from "@/lib/use-now";
import type { DayHours } from "@/types/business";

export function OpenStatus({ hours }: { hours: DayHours[] }) {
  const t = useTranslations("common");
  const now = useNow();
  // Nobody told us the hours, which is not the same as closed.
  if (hours.every((day) => day === null)) return null;
  if (now === null) return <span className="invisible text-sm">{t("closed")}</span>;
  const open = isOpenAt(hours, now);
  return (
    <span className={cx("text-sm font-medium whitespace-nowrap", open ? "text-success-deep" : "text-muted")}>
      {open ? t("open") : t("closed")}
    </span>
  );
}
