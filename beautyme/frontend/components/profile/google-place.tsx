"use client";

import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;

let script: Promise<void> | undefined;
/** Google allows one copy per page, so the language stays that of the first panel opened. */
const loadGoogle = (language: string) => script ??= new Promise((resolve, reject) => {
  const tag = document.createElement("script");
  const options = new URLSearchParams({ key: KEY ?? "", v: "weekly", libraries: "places", loading: "async", language, region: "UZ" });
  tag.src = `https://maps.googleapis.com/maps/api/js?${options}`;
  tag.async = true;
  tag.onload = () => resolve();
  tag.onerror = () => { script = undefined; reject(new Error("Google did not load")); };
  document.head.append(tag);
});

/**
 * Google's own panel with the place's photos, rating, hours and reviews. It carries the credits
 * Google requires and, unlike the Places API, may stand next to a map that is not Google's.
 */
export function GooglePlace({ id }: { id: string }) {
  const t = useTranslations("unclaimed");
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(!KEY);

  useEffect(() => {
    const target = box.current;
    if (!KEY || !target) return;
    let current = true;
    const fail = () => { if (current) setFailed(true); };
    // Google reports a refused key only this way.
    Object.assign(window, { gm_authFailure: fail });
    const panel = document.createElement("gmp-place-details");
    const request = document.createElement("gmp-place-details-place-request");
    request.setAttribute("place", id);
    // The address, phone and website are already on the page.
    const parts = ["media", "rating", "opening-hours", "reviews"].map((part) => document.createElement(`gmp-place-${part}`));
    parts[0].setAttribute("lightbox-preferred", "");
    // Google's credit must stay visible. Gray is the quietest colour Google offers for it.
    const credit = document.createElement("gmp-place-attribution");
    credit.setAttribute("light-scheme-color", "gray");
    panel.append(request, ...parts, credit);
    panel.addEventListener("gmp-error", fail);
    loadGoogle(locale).then(() => { if (current) target.replaceChildren(panel); }, fail);
    return () => { current = false; panel.remove(); };
  }, [id, locale]);

  if (failed) return null;
  return (
    <section className="min-w-0">
      <h2 className="mb-1 text-xl font-semibold tracking-[-0.01em]">{t("panelTitle")}</h2>
      <p className="mb-4 text-sm text-muted">{t("panelNote")}</p>
      <div ref={box} className="google-panel min-h-96 overflow-x-auto rounded-card border border-line" />
    </section>
  );
}
