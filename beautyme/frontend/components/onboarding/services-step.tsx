"use client";

import { Plus, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { StepForm } from "@/components/onboarding/step-form";
import type { StepProps } from "@/components/onboarding/wizard";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";

type Row = { key: number; id?: number; name_uz: string; name_ru: string; name_en: string; description: string; price: string; duration_minutes: string };
const MAX_SERVICES = 60;
const emptyRow = (key: number): Row => ({ key, name_uz: "", name_ru: "", name_en: "", description: "", price: "", duration_minutes: "60" });

export function ServicesStep({ business, submit, save, touch }: StepProps) {
  const t = useTranslations("onboarding.services");
  const [rows, setRows] = useState<Row[]>(() => (business.services.length
    ? business.services.map((s, key) => ({ ...s, key, price: String(s.price), duration_minutes: String(s.duration_minutes) }))
    : [emptyRow(0)]));

  const field = (row: Row, index: number, name: Exclude<keyof Row, "key" | "id">, digits = false) => ({
    label: t(name),
    value: row[name],
    error: submit.fieldError(`services.${index}.${name}`),
    onChange: (e: { target: { value: string } }) => {
      const value = digits ? e.target.value.replace(/\D/g, "") : e.target.value;
      setRows(rows.map((r) => (r.key === row.key ? { ...r, [name]: value } : r)));
    },
  });

  return (
    <StepForm
      submit={submit}
      onSubmit={() => save({ services: rows.map(({ id, price, duration_minutes, name_uz, name_ru, name_en, description }) => (
        { id, name_uz, name_ru, name_en, description, price: price || null, duration_minutes: duration_minutes || null })) })}
    >
      {submit.fieldError("services") && <FormAlert>{submit.fieldError("services")}</FormAlert>}
      <ul className="grid gap-4">
        {rows.map((row, i) => (
          <li key={row.key}>
            <fieldset className="grid gap-4 rounded-card border border-line p-4 sm:p-5">
              <legend className="sr-only">{t("number", { number: i + 1 })}</legend>
              <div className="flex items-end gap-2">
                <div className="flex-1"><TextField maxLength={120} required {...field(row, i, "name_uz")} /></div>
                {rows.length > 1 && (
                  <Button variant="ghost" className="px-3" aria-label={t("remove", { number: i + 1 })} onClick={() => { submit.setError(null); touch(); setRows(rows.filter((r) => r.key !== row.key)); }}>
                    <Trash2 aria-hidden className="size-4.5" />
                  </Button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-4">
                <TextField inputMode="numeric" required maxLength={9} placeholder="150000" {...field(row, i, "price", true)} />
                <TextField inputMode="numeric" required maxLength={3} {...field(row, i, "duration_minutes", true)} />
              </div>
              <details open={Boolean(row.name_ru || row.name_en || row.description) || undefined}>
                <summary className="min-h-9 cursor-pointer content-center text-sm font-medium">{t("more")}</summary>
                <div className="mt-3 grid gap-4 sm:grid-cols-2">
                  <TextField maxLength={120} {...field(row, i, "name_ru")} />
                  <TextField maxLength={120} {...field(row, i, "name_en")} />
                  <div className="sm:col-span-2"><TextField maxLength={300} {...field(row, i, "description")} /></div>
                </div>
              </details>
            </fieldset>
          </li>
        ))}
      </ul>
      {rows.length < MAX_SERVICES && (
        <Button variant="secondary" className="justify-self-start" onClick={() => setRows([...rows, emptyRow(Math.max(...rows.map((r) => r.key)) + 1)])}>
          <Plus aria-hidden className="size-4" />{t("add")}
        </Button>
      )}
    </StepForm>
  );
}
