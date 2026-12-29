import type { DayHours } from "@/types/business";

const MINUTE = 60_000;
/** Tashkent is UTC+5 all year; there is no daylight saving time. */
const TASHKENT_OFFSET = 5 * 60 * MINUTE;

export function tashkentClock(now: number): { day: number; minutes: number } {
  const local = new Date(now + TASHKENT_OFFSET);
  return {
    day: (local.getUTCDay() + 6) % 7, // Monday = 0
    minutes: local.getUTCHours() * 60 + local.getUTCMinutes(),
  };
}

export function isOpenAt(hours: DayHours[], now: number): boolean {
  const { day, minutes } = tashkentClock(now);
  const today = hours[day];
  if (today && minutes >= today[0] && minutes < today[1]) return true;
  // Late closers: yesterday's hours may run past midnight.
  const yesterday = hours[(day + 6) % 7];
  return Boolean(yesterday && minutes + 1440 < yesterday[1]);
}
