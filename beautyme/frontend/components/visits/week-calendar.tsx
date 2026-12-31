"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { FormDialog } from "@/components/dashboard/quick-form";
import { VisitCard } from "@/components/visits/visit-card";
import { Dialog } from "@/components/ui/dialog";
import { cx } from "@/lib/cx";
import { addDays, dayOf, formatDate, weekdayOf } from "@/lib/format";
import type { Calendar, Visit } from "@/types/customer";

const time = (iso: string) => formatDate(iso, true).slice(11);

/** Seven days side by side, or below each other on a phone. */
export function WeekCalendar({ business, start, today, data }: { business: number; start: string; today: string; data: Calendar }) {
  const t = useTranslations("visits");
  const names = useTranslations("days");
  const [openId, setOpenId] = useState<number | null>(null);
  const open = data.appointments.find((v) => v.id === openId);
  return (
    <>
      <ol className="grid gap-px overflow-hidden rounded-card border border-line bg-line xl:grid-cols-[repeat(7,minmax(0,1fr))]">
        {[0, 1, 2, 3, 4, 5, 6].map((n) => {
          const day = addDays(start, n);
          const visits = data.appointments.filter((v) => dayOf(v.starts_at) === day);
          const blocks = data.blocks.filter((b) => dayOf(b.starts_at) <= day && day <= dayOf(b.ends_at));
          return (
            <li key={day} className="grid min-w-0 content-start gap-2 bg-canvas p-3 xl:min-h-72">
              <h3 className={cx("text-sm", day === today ? "font-semibold text-accent-deep" : "text-muted")}>{names(String(weekdayOf(day)) as "0")} <span className="tabular-nums">{day.slice(8)}.{day.slice(5, 7)}</span></h3>
              {blocks.map((b) => (
                <div key={b.id} className="grid justify-items-start gap-1 rounded-lg border border-dashed border-control p-2 text-sm">
                  <span className="font-medium">{t("blocked")}{b.employee_name && `: ${b.employee_name}`}</span>
                  <span className="text-muted tabular-nums">{dayOf(b.starts_at) === day ? time(b.starts_at) : "00:00"}–{dayOf(b.ends_at) === day ? time(b.ends_at) : "24:00"}</span>
                  {b.note && <span className="max-w-full break-words">{b.note}</span>}
                  <FormDialog method="DELETE" path={`owner/businesses/${business}/blocks/${b.id}`} trigger={t("unblock")} className="!min-h-9 !px-2.5 !whitespace-normal" title={t("unblock")} body={t("unblockBody")} confirm={t("unblock")} />
                </div>
              ))}
              {visits.map((v) => <Item key={v.id} visit={v} onOpen={() => setOpenId(v.id)} />)}
              {visits.length + blocks.length === 0 && <p className="text-sm text-muted">{t("free")}</p>}
            </li>
          );
        })}
      </ol>
      {open && <Dialog title={open.customer_name} onClose={() => setOpenId(null)} className="sm:max-w-lg"><VisitCard visit={open} className="" /></Dialog>}
    </>
  );
}

const tones: Partial<Record<Visit["status"], string>> = {
  PENDING: "bg-warning-soft text-warning-deep", CONFIRMED: "bg-success-soft text-success-deep", NO_SHOW: "bg-error-soft text-error-deep",
};

function Item({ visit, onOpen }: { visit: Visit; onOpen: () => void }) {
  const t = useTranslations("visits");
  const locale = useLocale();
  return (
    <button type="button" onClick={onOpen} aria-haspopup="dialog" className={cx("grid min-w-0 gap-0.5 rounded-lg p-2 text-left text-sm hover:outline-2 hover:outline-ink", tones[visit.status] ?? "bg-surface text-muted")}>
      <span className="font-semibold tabular-nums">{time(visit.starts_at)}–{time(visit.ends_at)}</span>
      <span className="break-words text-ink">{visit.customer_name}</span>
      <span className="break-words">{visit.service_names[locale]}{visit.employee_name && `, ${visit.employee_name}`}</span>
      <span className="text-xs font-medium">{t(`status.${visit.status}`)}</span>
    </button>
  );
}
