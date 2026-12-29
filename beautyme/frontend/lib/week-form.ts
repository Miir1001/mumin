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
