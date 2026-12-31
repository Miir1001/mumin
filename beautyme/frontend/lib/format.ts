import type { Locale } from "@/i18n/routing";

/**
 * Formatted by hand because ICU data for Uzbek differs between Node and
 * browsers, which would cause hydration mismatches.
 */
export function formatNumber(value: number, locale: Locale): string {
  return String(value).replace(/\B(?=(\d{3})+$)/g, locale === "en" ? "," : "\u00a0");
}

export function formatDecimal(value: number, locale: Locale): string {
  const text = value.toFixed(1);
  return locale === "en" ? text : text.replace(".", ",");
}

export function formatTime(minutes: number): string {
  const h = Math.floor(minutes / 60) % 24;
  return `${String(h).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** +998901234567 as +998 90 123 45 67. */
export function formatPhone(phone: string): string {
  return phone.replace(/^(\+998)(\d{2})(\d{3})(\d{2})(\d{2})$/, "$1 $2 $3 $4 $5");
}

/** 28.12.2026, or with the time. Tashkent is UTC+5 all year. */
export function formatDate(iso: string, withTime = false): string {
  const [date, time] = new Date(Date.parse(iso) + 5 * 3_600_000).toISOString().split("T");
  return `${date.split("-").reverse().join(".")}${withTime ? ` ${time.slice(0, 5)}` : ""}`;
}

/** The Tashkent calendar day of a moment, as 2026-12-28. */
export const dayOf = (iso: string) => new Date(Date.parse(iso) + 5 * 3_600_000).toISOString().slice(0, 10);

/** 0 is Monday, like in the opening hours. Takes a calendar day. */
export const weekdayOf = (day: string) => ((new Date(day).getUTCDay() + 6) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Some days before or after a calendar day. */
export const addDays = (day: string, days: number) => new Date(Date.parse(day) + days * 86_400_000).toISOString().slice(0, 10);

/** A calendar day in Tashkent as 2026-12-28, today or some days later. For date fields. */
export function tashkentDay(later = 0): string {
  return new Date(Date.now() + (5 + later * 24) * 3_600_000).toISOString().slice(0, 10);
}
