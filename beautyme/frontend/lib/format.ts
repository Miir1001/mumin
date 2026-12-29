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
