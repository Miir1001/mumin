"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormAlert, TextArea, TextField } from "@/components/ui/field";
import { Skeleton } from "@/components/ui/states";
import { Link, useRouter } from "@/i18n/navigation";
import { getAvailability } from "@/lib/api";
import { RequestError, send } from "@/lib/browser-api";
import { cx } from "@/lib/cx";
import { dayOf, formatDate, formatNumber, formatPhone, weekdayOf } from "@/lib/format";
import { withNext } from "@/lib/safe-next";
import { useSubmit } from "@/lib/use-submit";
import type { BusinessProfile } from "@/types/business";
import type { Availability } from "@/types/customer";

type Choice = { service: number; employee: number | null; time: string | null };

export function BookingFlow({ business, initial, user }: {
  business: Pick<BusinessProfile, "slug" | "name" | "services" | "employees">;
  initial: Choice;
  user: { name: string; phone: string } | null;
}) {
  const t = useTranslations("booking");
  const days = useTranslations("days");
  const common = useTranslations("common");
  const account = useTranslations("account");
  const locale = useLocale();
  const router = useRouter();
  const submit = useSubmit();
  const [choice, setChoice] = useState(initial);
  const [day, setDay] = useState(initial.time && dayOf(initial.time));
  const [round, setRound] = useState(0);
  const [found, setFound] = useState<{ key: string; data: Availability | null } | null>(null);

  const { service: serviceId, employee, time } = choice;
  const key = `${serviceId}:${employee ?? ""}:${round}`;
  useEffect(() => {
    let active = true;
    getAvailability(business.slug, serviceId, employee).catch(() => null).then((data) => {
      if (active) setFound({ key, data });
    });
    return () => { active = false; };
  }, [business.slug, serviceId, employee, key]);

  const service = business.services.find((s) => s.id === serviceId) ?? business.services[0];
  const team = business.employees.filter((e) => e.services.length === 0 || e.services.includes(serviceId));
  const loading = found?.key !== key;
  const data = loading ? null : found.data;
  const open = data?.days.filter((d) => d.times.length > 0) ?? [];
  // The first free day is shown until the visitor picks one.
  const shownDay = open.find((d) => d.date === day) ?? open[0];
  // Another service or specialist may not be free at the chosen time.
  const chosenTime = shownDay?.times.includes(time ?? "") ? time : null;

  const choose = (change: Partial<Choice>) => { submit.setError(null); setChoice({ ...choice, ...change }); };
  const pickService = (id: number) => {
    const stays = business.employees.find((e) => e.id === employee && (e.services.length === 0 || e.services.includes(id)));
    choose({ service: id, employee: stays?.id ?? null });
  };
  const dayText = (date: string) => `${days(String(weekdayOf(date)) as "0")}, ${date.split("-").reverse().join(".")}`;

  const book = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const done = await submit.run(async () => {
      try {
        return await send<{ id: number }>("POST", "customer/appointments", {
          business: business.slug, service: serviceId, employee, starts_at: chosenTime, name: form.get("name"), note: form.get("note"),
        });
      } catch (error) {
        // Somebody was faster: show what is left.
        if (error instanceof RequestError && error.code === "slot_taken") setRound(round + 1);
        throw error;
      }
    });
    if (done) {
      router.push("/account/bookings?sent=1");
      router.refresh();
    }
  };

  const back = `/booking?${new URLSearchParams({
    business: business.slug, service: String(serviceId), ...(employee && { employee: String(employee) }), ...(chosenTime && { time: chosenTime }),
  })}`;

  return (
    <div className="grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="grid min-w-0 content-start gap-10">
        <Step title={t("service")}>
          <div className="grid gap-2">
            {business.services.map((s) => (
              <Option key={s.id} name="service" checked={s.id === serviceId} onChange={() => pickService(s.id)} className="flex items-center justify-between gap-4 px-4 py-3">
                <span className="min-w-0"><span className="block font-medium break-words">{s.name}</span><span className="text-sm opacity-80">{common("minutes", { count: s.minutes })}</span></span>
                <span className="shrink-0 font-medium">{common("price", { amount: formatNumber(s.price, locale) })}</span>
              </Option>
            ))}
          </div>
        </Step>
        {team.length > 0 && (
          <Step title={t("specialist")}>
            <div className="flex flex-wrap gap-2">
              <Option name="employee" checked={employee === null} onChange={() => choose({ employee: null })} className="px-4 py-2.5 font-medium">{t("anyone")}</Option>
              {team.map((e) => (
                <Option key={e.id} name="employee" checked={employee === e.id} onChange={() => choose({ employee: e.id })} className="px-4 py-2.5">
                  <span className="font-medium break-words">{e.name}</span>{e.specialty && <span className="block text-sm opacity-80">{e.specialty}</span>}
                </Option>
              ))}
            </div>
          </Step>
        )}
        <Step title={t("day")}>
          {loading && <div role="status" className="flex gap-2 overflow-hidden"><span className="sr-only">{t("loading")}</span>{[1, 2, 3, 4, 5].map((n) => <Skeleton key={n} className="h-16 w-20 shrink-0" />)}</div>}
          {!loading && !data && <div role="alert" className="flex flex-wrap items-center gap-3"><p>{t("failed")}</p><Button variant="secondary" size="sm" onClick={() => setRound(round + 1)}>{t("retry")}</Button></div>}
          {data && open.length === 0 && <p className="rounded-xl bg-surface px-4 py-3">{t(data.accepts_bookings ? "noDays" : "closedTitle")}</p>}
          {data && open.length > 0 && (
            <div className="scroll-strip relative -mx-4 flex gap-2 px-4 py-1 sm:mx-0 sm:px-0">
              {data.days.map(({ date, times }) => (
                <Option key={date} name="day" checked={date === shownDay?.date} disabled={times.length === 0} onChange={() => { setDay(date); choose({ time: null }); }} className="w-22 shrink-0 px-1 py-2.5 text-center">
                  <span className="block text-xs opacity-80">{days(String(weekdayOf(date)) as "0")}</span>
                  <span className="font-semibold tabular-nums">{date.slice(8)}.{date.slice(5, 7)}</span>
                </Option>
              ))}
            </div>
          )}
        </Step>
        {shownDay && (
          <Step title={t("time")}>
            <p className="mb-3 text-muted">{dayText(shownDay.date)}</p>
            <div className="grid grid-cols-[repeat(auto-fill,minmax(5rem,1fr))] gap-2">
              {shownDay.times.map((at) => (
                <Option key={at} name="time" checked={at === chosenTime} onChange={() => { setDay(shownDay.date); choose({ time: at }); }} className="px-2 py-2.5 text-center font-medium tabular-nums">{at.slice(11, 16)}</Option>
              ))}
            </div>
          </Step>
        )}
      </div>
      <form id={submit.formId} onSubmit={book} noValidate className="grid content-start gap-5 lg:sticky lg:top-24 lg:self-start">
        <h2 className="text-xl font-semibold tracking-[-0.01em]">{t("details")}</h2>
        {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
        {user && (
          <>
            <TextField name="name" label={t("name")} hint={t("phone", { phone: formatPhone(user.phone) })} autoComplete="name" required maxLength={120} defaultValue={user.name} error={submit.fieldError("name")} />
            <TextArea name="note" label={t("note")} maxLength={300} rows={2} error={submit.fieldError("note")} />
          </>
        )}
        <div className="rounded-card bg-surface p-5">
          <h3 className="font-semibold">{t("summary")}</h3>
          <dl aria-live="polite" className="mt-2 grid gap-1">
            <div><dt className="sr-only">{t("service")}</dt><dd className="break-words">{service.name}{employee && `, ${team.find((e) => e.id === employee)?.name}`}</dd></div>
            <div><dt className="sr-only">{t("time")}</dt><dd className="font-medium">{chosenTime ? `${dayText(dayOf(chosenTime))}, ${formatDate(chosenTime, true).slice(11)}` : t("notChosen")}</dd></div>
            <div className="mt-2 flex justify-between gap-3 border-t border-line pt-3"><dt>{t("price")}</dt><dd className="font-semibold">{common("price", { amount: formatNumber(service.price, locale) })}</dd></div>
          </dl>
          <p className="mt-2 text-sm text-muted">{t("payThere")}</p>
        </div>
        {user ? <Button type="submit" size="lg" disabled={!chosenTime || submit.pending}>{t("send")}</Button> : (
          <div className="grid gap-3">
            <p>{t("signInFirst")}</p>
            <Link href={withNext("/login", back)} className={buttonClasses("primary", "lg")}>{account("signIn")}</Link>
            <Link href={withNext("/register", back)} className={buttonClasses("secondary", "lg")}>{t("create")}</Link>
          </div>
        )}
        {data && <p className="text-sm text-muted">{t("rules", { hours: data.cancel_hours })}</p>}
      </form>
    </div>
  );
}

function Step({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-3 text-xl font-semibold tracking-[-0.01em]">{title}</legend>
      {children}
    </fieldset>
  );
}

/** A radio button that looks like a tile. */
function Option({ name, checked, disabled, onChange, className, children }: {
  name: string; checked: boolean; disabled?: boolean; onChange: () => void; className?: string; children: ReactNode;
}) {
  return (
    <label className={cx(
      "relative cursor-pointer rounded-xl border has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink",
      checked ? "border-ink bg-ink text-white" : disabled ? "cursor-not-allowed border-line bg-surface text-muted" : "border-control hover:border-ink",
      className,
    )}>
      <input type="radio" name={name} checked={checked} disabled={disabled} onChange={onChange} className="sr-only" />
      {children}
    </label>
  );
}
