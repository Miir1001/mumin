import type { Metadata } from "next";
import { routing } from "@/i18n/routing";

/** Canonical and language links. Filtered variants all point at the plain page. */
export function pageLinks(locale: string, path: string): Metadata["alternates"] {
  const href = (l: string) => (l === routing.defaultLocale ? path || "/" : `/${l}${path}`);
  return {
    canonical: href(locale),
    languages: { ...Object.fromEntries(routing.locales.map((l) => [l, href(l)])), "x-default": href(routing.defaultLocale) },
  };
}
