"use client";

import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert, TextArea, TextField } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";
import type { AdminPlan, Placement } from "@/types/billing";

const LANGUAGES = ["uz", "ru", "en"] as const;
const PLACES: Placement[] = ["FEATURED", "CATEGORY", "SEARCH", "MAP", "HOMEPAGE"];
const FLAGS = ["advanced_analytics", "insights", "offers", "priority_support"] as const;

/** Everything about a plan. The free plan has no price and no paid places to edit. */
export function EditPlan({ plan, name }: { plan: AdminPlan; name: string }) {
  const t = useTranslations("admin");
  const ads = useTranslations("ads");
  const panel = useTranslations("panel");
  const router = useRouter();
  const submit = useSubmit();
  const [open, setOpen] = useState(false);
  const free = plan.code === "FREE";
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const text = (key: string) => [key, form.get(key)];
    const data = Object.fromEntries([
      ...LANGUAGES.flatMap((l) => [text(`name_${l}`), text(`description_${l}`)]),
      text("max_photos"), text("manager_accounts"),
      ...FLAGS.map((key) => [key, form.has(key)]),
      ...(free ? [] : [text("monthly_price"), text("yearly_price"), ["is_active", form.has("is_active")], ["placements", form.getAll("placements")]]),
    ]);
    if (await submit.run(async () => { await send("PATCH", `admin/plans/${plan.id}`, data); return true; })) {
      setOpen(false);
      router.refresh();
    }
  };
  const field = (key: "name_uz" | "name_ru" | "name_en" | "monthly_price" | "yearly_price" | "max_photos" | "manager_accounts", label: string, isNumber = true) => (
    <TextField key={key} name={key} label={label} defaultValue={String(plan[key])} error={submit.fieldError(key)} autoComplete="off" inputMode={isNumber ? "numeric" : undefined} maxLength={isNumber ? undefined : 40} />
  );
  const box = "flex min-h-10 items-center gap-3";
  const tick = "size-5 shrink-0 accent-ink";
  return (
    <>
      <Button variant="secondary" size="sm" aria-haspopup="dialog" aria-label={`${panel("edit")}: ${name}`} onClick={() => setOpen(true)}>{panel("edit")}</Button>
      {open && (
        <Dialog title={name} onClose={() => setOpen(false)} className="sm:max-w-2xl">
          <form id={submit.formId} onSubmit={save} noValidate className="grid gap-5">
            {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
            {!free && (
              <>
                <div className="grid gap-4 sm:grid-cols-2">{field("monthly_price", t("money.monthly_price"))}{field("yearly_price", t("money.yearly_price"))}</div>
                <label className={box}><input type="checkbox" name="is_active" defaultChecked={plan.is_active} className={tick} />{t("money.is_active")}</label>
              </>
            )}
            <div className="grid gap-4 sm:grid-cols-3">{LANGUAGES.map((l) => field(`name_${l}`, t(`items.name_${l}`), false))}</div>
            {LANGUAGES.map((l) => <TextArea key={l} name={`description_${l}`} lang={l} rows={2} maxLength={300} label={t(`money.description_${l}`)} defaultValue={plan[`description_${l}`]} error={submit.fieldError(`description_${l}`)} />)}
            <div className="grid gap-4 sm:grid-cols-2">{field("max_photos", t("money.max_photos"))}{field("manager_accounts", t("money.manager_accounts"))}</div>
            <div>{FLAGS.map((key) => <label key={key} className={box}><input type="checkbox" name={key} defaultChecked={plan[key]} className={tick} />{t(`money.${key}`)}</label>)}</div>
            {!free && (
              <fieldset>
                <legend className="text-sm font-medium">{t("money.placements")}</legend>
                {PLACES.map((p) => <label key={p} className={box}><input type="checkbox" name="placements" value={p} defaultChecked={plan.placements.includes(p)} className={tick} />{ads(`placement.${p}`)}</label>)}
              </fieldset>
            )}
            <div className="flex flex-wrap gap-3">
              <Button type="submit" disabled={submit.pending}>{panel("save")}</Button>
              <Button variant="secondary" onClick={() => setOpen(false)}>{panel("cancel")}</Button>
            </div>
          </form>
        </Dialog>
      )}
    </>
  );
}
