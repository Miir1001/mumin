import { formatTime } from "@/lib/format";
import type { OwnerDay } from "@/types/owner";

export type DayForm = { open: boolean; from: string; to: string; hasBreak: boolean; breakFrom: string; breakTo: string };

const minutes = (time: string) => {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
};

/** Times that are earlier than opening belong to the night after. */
export function toOwnerDay(weekday: number, day: DayForm): OwnerDay {
  const opens = minutes(day.from);
  const after = (time: string) => (minutes(time) <= opens ? minutes(time) + 1440 : minutes(time));
  return {
    weekday, opens_at: opens, closes_at: after(day.to),
    break_start: day.hasBreak ? after(day.breakFrom) : null,
    break_end: day.hasBreak ? after(day.breakTo) : null,
  };
}

/** Seven rows for the form. An empty week starts with common hours to adjust. */
export function toWeek(days: OwnerDay[]): DayForm[] {
  return Array.from({ length: 7 }, (_, weekday) => {
    const row = days.find((d) => d.weekday === weekday);
    return {
      open: days.length ? Boolean(row) : weekday < 6,
      from: formatTime(row?.opens_at ?? 540), to: formatTime(row?.closes_at ?? 1200),
      hasBreak: row?.break_start != null,
      breakFrom: formatTime(row?.break_start ?? 780), breakTo: formatTime(row?.break_end ?? 840),
    };
  });
}

export const fromWeek = (week: DayForm[]): OwnerDay[] => week.flatMap((day, weekday) => (day.open ? [toOwnerDay(weekday, day)] : []));
