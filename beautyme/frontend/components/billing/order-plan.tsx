"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Price } from "@/components/business/price";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { yearlySaving } from "@/lib/plans";
import { useSubmit } from "@/lib/use-submit";
import type { Payment, Period, Plan } from "@/types/billing";

/** Creates an invoice and opens it. Nothing is switched on here. */
export function OrderPlan({ business, plan, label, note, primary }: {
  business: number; plan: Plan; label: string; note: string; primary?: boolean;
}) {
  const t = useTranslations("billing");
  const panel = useTranslations("panel");
  const locale = useLocale();
  const router = useRouter();
  const submit = useSubmit();
  const [open, setOpen] = useState(false);
  const [period, setPeriod] = useState<Period>("MONTH");
  const order = async (event: FormEvent) => {
    event.preventDefault();
    const payment = await submit.run(() => send<Payment>("POST", `owner/businesses/${business}/subscription`, { plan: plan.code, period }));
    if (payment) router.push(`/business/payments/${payment.id}`);
  };
  const saving = yearlySaving(plan);
  return (
    <>
      <Button variant={primary ? "primary" : "secondary"} aria-haspopup="dialog" onClick={() => setOpen(true)} className="w-full !whitespace-normal">{label}</Button>
      {open && (
        <Dialog title={plan.names[locale]} onClose={() => setOpen(false)}>
          <form id={submit.formId} onSubmit={order} className="grid gap-5">
            {submit.error && <FormAlert>{submit.formError ?? submit.text(submit.error.errors[0].code)}</FormAlert>}
            <p className="text-muted">{note}</p>
            <fieldset className="grid gap-3">
              <legend className="mb-2 text-sm font-medium">{t("period")}</legend>
              {(["MONTH", "YEAR"] as const).map((value) => (
                <label key={value} className="flex min-h-14 items-center gap-3 rounded-xl border border-control px-4 has-checked:border-ink has-checked:bg-surface">
                  <input type="radio" name="period" value={value} checked={period === value} onChange={() => setPeriod(value)} className="size-5 accent-ink" />
                  <span className="flex flex-1 flex-wrap items-baseline justify-between gap-x-3">
                    <span>{t(value)}{value === "YEAR" && saving > 0 && <span className="ml-2 text-sm text-success-deep">{t("saving", { percent: saving })}</span>}</span>
                    <span className="font-semibold"><Price value={value === "YEAR" ? plan.yearly_price : plan.monthly_price} /></span>
                  </span>
                </label>
              ))}
            </fieldset>
            <p className="text-sm text-muted">{t("noAuto")}</p>
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={submit.pending}>{t("toPayment")}</Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>{panel("cancel")}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
