"use client";

import { useLocale } from "next-intl";
import { useEffect, useEffectEvent, useRef } from "react";
import { cx } from "@/lib/cx";

const KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_KEY;
export const googleReady = Boolean(KEY);

let script: Promise<void> | undefined;
/** Google allows one copy per page, so the language stays that of the first panel opened. */
const loadGoogle = (language: string) => script ??= new Promise((resolve, reject) => {
  const tag = document.createElement("script");
  const options = new URLSearchParams({ key: KEY ?? "", v: "weekly", libraries: "places", loading: "async", language, region: "UZ" });
  tag.src = `https://maps.googleapis.com/maps/api/js?${options}`;
  tag.async = true;
  tag.onload = () => resolve();
  tag.onerror = () => { script = undefined; tag.remove(); reject(new Error("Google did not load")); };
  document.head.append(tag);
});

export function element(name: string, attributes: Record<string, string> = {}, ...children: Element[]) {
  const node = document.createElement(name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

/** Google's credit must stay visible. Gray is the quietest colour Google offers for it. */
export const credit = () => element("gmp-place-attribution", { "light-scheme-color": "gray" });

/**
 * One of Google's own panels (Places UI Kit) in our colours. It carries the credits Google
 * requires and, unlike the Places API, may stand next to a map that is not Google's.
 */
export function GooglePanel({ content, id, onFail, className }: {
  /** Builds the panel's elements. */
  content: () => Element;
  /** Another value builds the panel again. */
  id: string;
  onFail: () => void;
  className?: string;
}) {
  const locale = useLocale();
  const box = useRef<HTMLDivElement>(null);
  const build = useEffectEvent(content);
  const failed = useEffectEvent(onFail);

  useEffect(() => {
    const target = box.current;
    if (!target) return;
    let current = true;
    const fail = () => { if (current) failed(); };
    // Google reports a refused key only this way.
    Object.assign(window, { gm_authFailure: fail });
    const panel = build();
    panel.addEventListener("gmp-error", fail);
    loadGoogle(locale).then(() => { if (current) target.replaceChildren(panel); }, fail);
    return () => { current = false; panel.remove(); };
  }, [id, locale]);

  return <div ref={box} className={cx("google-panel min-h-96 overflow-x-auto rounded-card border border-line", className)} />;
}
