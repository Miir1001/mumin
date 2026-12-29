"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { cx } from "@/lib/cx";
import { formatNumber } from "@/lib/format";
import { niceMax } from "@/lib/scale";

/** `axis` is the short label under a column, `title` the full one in the tooltip and the table. */
export type Bar = { key: string; axis: string; title: string; value: number };

/** One measure over time. Pointer and arrow keys read single bars; the table holds every value. */
export function BarChart({ title, keyHeader, bars }: { title: string; keyHeader: string; bars: Bar[] }) {
  const t = useTranslations("stats");
  const locale = useLocale();
  const [active, setActive] = useState<number | null>(null);
  const number = (value: number) => formatNumber(value, locale);
  const top = niceMax(Math.max(0, ...bars.map((b) => b.value)));
  const every = Math.ceil(bars.length / 6);
  const current = active === null ? null : bars[active];

  return (
    <figure className="rounded-card border border-line bg-canvas p-5 sm:p-6">
      <figcaption className="font-semibold">{title}</figcaption>
      {bars.every((b) => b.value === 0) ? <p className="py-10 text-center text-muted">{t("nothing")}</p> : (
        <>
          <div className="mt-6 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3">
            <div aria-hidden className="flex h-44 flex-col justify-between text-right text-xs text-muted tabular-nums">
              {[top, top / 2, 0].map((tick) => <span key={tick} className="-my-2 leading-4">{number(tick)}</span>)}
            </div>
            <div
              role="group" tabIndex={0} aria-label={`${title}. ${t("keys")}`}
              onPointerLeave={() => setActive(null)} onBlur={() => setActive(null)} onFocus={(e) => e.currentTarget.matches(":focus-visible") && setActive(bars.length - 1)}
              onKeyDown={(e) => {
                const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
                if (!step) return;
                e.preventDefault();
                setActive(Math.min(bars.length - 1, Math.max(0, (active ?? bars.length) + step)));
              }}
              className="relative h-44"
            >
              {[0, 50, 100].map((at) => <span key={at} aria-hidden className="absolute inset-x-0 border-t border-line" style={{ top: `${at}%` }} />)}
              <div aria-hidden className="absolute inset-0 flex">
                {bars.map((bar, i) => (
                  <span key={bar.key} onPointerEnter={() => setActive(i)} onPointerDown={() => setActive(i)} className="flex h-full min-w-0 flex-1 items-end justify-center px-px">
                    <span
                      className={cx("w-full max-w-6 rounded-t-sm", i === active ? "bg-ink" : "bg-accent-deep")}
                      style={{ height: bar.value ? `max(2px, ${(bar.value / top) * 100}%)` : 0 }}
                    />
                  </span>
                ))}
              </div>
              <p
                role="status"
                className={cx("pointer-events-none absolute -top-3 z-10 rounded-lg bg-canvas px-3 py-1.5 text-sm whitespace-nowrap shadow-float", !current && "invisible", (active ?? 0) < bars.length / 2 ? "left-0" : "right-0")}
                style={current && active !== null ? ((active < bars.length / 2)
                  ? { left: `${((active + 1) / bars.length) * 100}%` } : { right: `${((bars.length - active) / bars.length) * 100}%` }) : undefined}
              >
                {current && <><strong className="font-semibold tabular-nums">{number(current.value)}</strong> <span className="text-muted">{current.title}</span></>}
              </p>
            </div>
            <div aria-hidden className="col-start-2 mt-2 flex text-xs text-muted tabular-nums">
              {bars.map((bar, i) => (
                <span key={bar.key} className="flex min-w-0 flex-1 justify-center whitespace-nowrap">
                  {/* Counted from the last bar, so the most recent one is always named. */}
                  {(bars.length - 1 - i) % every === 0 && <span className="w-0 text-center"><span className="inline-block -translate-x-1/2">{bar.axis}</span></span>}
                </span>
              ))}
            </div>
          </div>
          <details className="mt-4">
            <summary className="text-sm text-muted">{t("table")}</summary>
            <div role="region" aria-label={title} tabIndex={0} className="mt-2 max-h-72 overflow-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b border-line text-left text-muted"><th scope="col" className="py-2 font-medium">{keyHeader}</th><th scope="col" className="py-2 text-right font-medium">{t("number")}</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {bars.map((bar) => <tr key={bar.key}><td className="py-2">{bar.title}</td><td className="py-2 text-right tabular-nums">{number(bar.value)}</td></tr>)}
                </tbody>
              </table>
            </div>
          </details>
        </>
      )}
    </figure>
  );
}
