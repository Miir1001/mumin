"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepForm } from "@/components/onboarding/step-form";
import { WeekFields } from "@/components/onboarding/week-fields";
import type { StepProps } from "@/components/onboarding/wizard";
import { Button } from "@/components/ui/button";
import { fromWeek, toWeek } from "@/lib/week-form";

export function HoursStep({ business, submit, save, touch }: StepProps) {
  const t = useTranslations("onboarding.hours");
  const [week, setWeek] = useState(() => toWeek(business.working_hours));
  return (
    <StepForm submit={submit} onSubmit={() => save({ working_hours: fromWeek(week) })}>
      <WeekFields week={week} onChange={setWeek} submit={submit} />
      <Button variant="secondary" className="justify-self-start !whitespace-normal" onClick={() => { touch(); setWeek(week.map((d) => (d.open ? { ...week[0], open: true } : d))); }} disabled={!week[0].open}>{t("copy")}</Button>
    </StepForm>
  );
}
