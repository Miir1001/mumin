"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepForm } from "@/components/onboarding/step-form";
import type { StepProps } from "@/components/onboarding/wizard";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { formatTime } from "@/lib/format";
import { toOwnerDay, type DayForm } from "@/lib/week-form";

const WEEKDAYS = [0, 1, 2, 3, 4, 5, 6] as const;

export function HoursStep({ business, submit, save, touch }: StepProps) {
  const t = useTranslations("onboarding.hours");
  const days = useTranslations("days");
  const [week, setWeek] = useState<DayForm[]>(() => WEEKDAYS.map((weekday) => {
    const row = business.working_hours.find((d) => d.weekday === weekday);
    return {
      // A new listing starts with a common week that the owner adjusts.
      open: business.working_hours.length ? Boolean(row) : weekday < 6,
      from: formatTime(row?.opens_at ?? 540), to: formatTime(row?.closes_at ?? 1200),
      hasBreak: row?.break_start != null,
      breakFrom: formatTime(row?.break_start ?? 780), breakTo: formatTime(row?.break_end ?? 840),
    };
  }));
  const change = (day: number, changes: Partial<DayForm>) => {
    submit.setError(null);
    setWeek(week.map((d, i) => (i === day ? { ...d, ...changes } : d)));
  };
  const time = (day: number, name: "from" | "to" | "breakFrom" | "breakTo") => (
    <input
      type="time" required step={300} value={week[day][name]} aria-label={`${days(`${day as 0}`)}: ${t(name)}`}
      onChange={(e) => change(day, { [name]: e.target.value })}
      className="min-h-11 rounded-control border border-control bg-canvas px-2.5 tabular-nums hover:border-ink"
    />
  );
  const open = WEEKDAYS.filter((day) => week[day].open);

  return (
    <StepForm submit={submit} onSubmit={() => save({ working_hours: open.map((day) => toOwnerDay(day, week[day])) })}>
      <ul className="divide-y divide-line border-y border-line">
        {WEEKDAYS.map((day) => {
          const row = open.indexOf(day);
          const problem = ["opens_at", "closes_at", "break_start", "break_end"]
            .map((name) => submit.fieldError(`working_hours.${row}.${name}`)).find(Boolean);
          return (
            <li key={day} className="grid gap-x-4 gap-y-3 py-4 sm:grid-cols-[10rem_minmax(0,1fr)]">
              <label className="flex min-h-11 items-center gap-3 font-medium">
                <input type="checkbox" checked={week[day].open} onChange={(e) => change(day, { open: e.target.checked })} className="size-5 accent-ink" />
                {days(`${day}`)}
              </label>
              {week[day].open ? (
                <div className="grid gap-3">
                  <div className="flex flex-wrap items-center gap-2">{time(day, "from")}<span aria-hidden>–</span>{time(day, "to")}</div>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="mr-1 flex min-h-11 items-center gap-2.5 text-sm">
                      <input type="checkbox" checked={week[day].hasBreak} onChange={(e) => change(day, { hasBreak: e.target.checked })} className="size-4.5 accent-ink" />{t("break")}
                    </label>
                    {week[day].hasBreak && <span className="flex items-center gap-2">{time(day, "breakFrom")}<span aria-hidden>–</span>{time(day, "breakTo")}</span>}
                  </div>
                  {problem && <FormAlert>{problem}</FormAlert>}
                </div>
              ) : <p className="flex items-center text-muted">{t("closed")}</p>}
            </li>
          );
        })}
      </ul>
      <Button variant="secondary" className="justify-self-start !whitespace-normal" onClick={() => { touch(); setWeek(week.map((d) => (d.open ? { ...week[0], open: true } : d))); }} disabled={!week[0].open}>{t("copy")}</Button>
    </StepForm>
  );
}
