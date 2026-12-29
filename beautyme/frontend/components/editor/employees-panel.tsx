"use client";

import { Pencil, Plus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { FormDialog } from "@/components/dashboard/quick-form";
import { WeekFields } from "@/components/onboarding/week-fields";
import { Button } from "@/components/ui/button";
import { FormAlert, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { useSubmit } from "@/lib/use-submit";
import { fromWeek, toWeek } from "@/lib/week-form";
import type { OwnerBusiness, OwnerEmployee } from "@/types/owner";

export function EmployeesPanel({ business, initial }: { business: OwnerBusiness; initial: OwnerEmployee[] }) {
  const t = useTranslations("team");
  const panel = useTranslations("panel");
  const locale = useLocale();
  const router = useRouter();
  const [editing, setEditing] = useState<OwnerEmployee | "new" | null>(null);
  const path = `owner/businesses/${business.id}/employees`;
  const serviceName = (id: number) => {
    const service = business.services.find((s) => s.id === id);
    return service && (service[`name_${locale}`] || service.name_uz);
  };
  const add = <Button onClick={() => setEditing("new")}><Plus aria-hidden className="size-4" />{t("add")}</Button>;

  if (editing) {
    return (
      <EmployeeForm
        key={editing === "new" ? "new" : editing.id} business={business} employee={editing === "new" ? null : editing} path={path}
        onClose={(changed) => { setEditing(null); if (changed) router.refresh(); }}
      />
    );
  }
  if (initial.length === 0) return <StateMessage headingLevel="h2" kind="empty" title={t("empty")} body={t("emptyBody")} action={add} />;
  return (
    <div className="grid gap-5">
      <ul className="divide-y divide-line">
        {initial.map((e) => (
          <li key={e.id} className="flex flex-wrap items-center justify-between gap-3 py-4 first:pt-0">
            <div className="min-w-0">
              <p className="font-medium break-words">{e.name}</p>
              <p className="text-sm text-muted">
                {[e.specialty, e.services.map(serviceName).filter(Boolean).join(", "), t(e.working_hours ? "differentHours" : "sameHours")].filter(Boolean).join(" · ")}
              </p>
            </div>
            <div className="flex gap-2">
              <Button variant="secondary" size="sm" aria-label={t("editLabel", { name: e.name })} onClick={() => setEditing(e)}><Pencil aria-hidden className="size-4" />{panel("edit")}</Button>
              <FormDialog trigger={panel("delete")} triggerLabel={t("removeLabel", { name: e.name })} variant="ghost" title={t("removeTitle", { name: e.name })} body={t("removeBody")} method="DELETE" path={`${path}/${e.id}`} confirm={panel("delete")} />
            </div>
          </li>
        ))}
      </ul>
      <div>{add}</div>
    </div>
  );
}

function EmployeeForm({ business, employee, path, onClose }: {
  business: OwnerBusiness; employee: OwnerEmployee | null; path: string; onClose: (changed: boolean) => void;
}) {
  const t = useTranslations("team");
  const panel = useTranslations("panel");
  const locale = useLocale();
  const submit = useSubmit();
  const [ownHours, setOwnHours] = useState(Boolean(employee?.working_hours));
  const [week, setWeek] = useState(() => toWeek(employee?.working_hours ?? business.working_hours));

  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const data = {
      name: form.get("name"), specialty: form.get("specialty"), services: form.getAll("services").map(Number),
      working_hours: ownHours ? fromWeek(week) : null,
    };
    const saved = await submit.run(() => send<OwnerEmployee>(employee ? "PATCH" : "POST", employee ? `${path}/${employee.id}` : path, data));
    if (saved) onClose(true);
  };
  return (
    <form id={submit.formId} onSubmit={save} noValidate className="grid gap-6">
      <h2 className="text-xl font-semibold">{employee ? t("editLabel", { name: employee.name }) : t("add")}</h2>
      {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
      <div className="grid gap-5 sm:grid-cols-2">
        <TextField name="name" required autoFocus maxLength={120} autoComplete="off" label={t("name")} defaultValue={employee?.name} error={submit.fieldError("name")} />
        <TextField name="specialty" maxLength={120} autoComplete="off" label={t("specialty")} hint={t("specialtyHint")} defaultValue={employee?.specialty} error={submit.fieldError("specialty")} />
      </div>
      <fieldset>
        <legend className="mb-1 text-sm font-medium">{t("services")}</legend>
        {business.services.length === 0 && <p className="text-muted">{t("noServices")}</p>}
        {business.services.map((s) => (
          <label key={s.id} className="flex min-h-10 items-center gap-3">
            <input type="checkbox" name="services" value={s.id} defaultChecked={employee?.services.includes(s.id)} className="size-5 shrink-0 accent-ink" />{s[`name_${locale}`] || s.name_uz}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-10 items-center gap-3 font-medium">
        <input type="checkbox" checked={ownHours} onChange={(e) => setOwnHours(e.target.checked)} className="size-5 shrink-0 accent-ink" />{t("ownHours")}
      </label>
      {ownHours && <WeekFields week={week} onChange={setWeek} submit={submit} />}
      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={submit.pending}>{panel("save")}</Button>
        <Button variant="secondary" onClick={() => onClose(false)}>{panel("cancel")}</Button>
      </div>
    </form>
  );
}
