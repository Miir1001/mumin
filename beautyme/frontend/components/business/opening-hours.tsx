"use client";

import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";
import { formatTime } from "@/lib/format";
import { tashkentClock } from "@/lib/hours";
import { useNow } from "@/lib/use-now";
import type { DayHours } from "@/types/business";

export function OpeningHours({ hours }: { hours: DayHours[] }) {
  const t = useTranslations();
  const now = useNow();
  const today = now === null ? -1 : tashkentClock(now).day;
  return (
    <dl className="grid gap-1 pt-2">
      {hours.map((day, i) => (
        <div key={i} aria-current={i === today ? "date" : undefined} className={cx("flex justify-between gap-4", i === today ? "font-semibold" : "text-muted")}>
          <dt>{t(`days.${i as 0 | 1 | 2 | 3 | 4 | 5 | 6}`)}</dt>
          <dd className="text-right tabular-nums">
            {day ? `${formatTime(day[0])}–${formatTime(day[1])}` : t("preview.closedDay")}
            {day?.length === 4 && <span className="block text-sm font-normal text-muted">{t("preview.break", { time: `${formatTime(day[2])}–${formatTime(day[3])}` })}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
