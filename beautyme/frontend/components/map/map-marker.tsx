import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

export type MarkerKind = "standard" | "premium" | "sponsored";

const kinds: Record<MarkerKind, string> = {
  standard: "border-control bg-canvas text-ink",
  premium: "border-ink bg-ink text-white",
  sponsored: "border-premium-deep bg-premium-soft text-premium-deep",
};

/**
 * Price marker for MapLibre's HTML markers. "sponsored" is a paid map position,
 * "premium" a business that pays for something else. Both carry a text label as
 * well as a color, so they are never mistaken for organic ones.
 */
export function MapMarker({ kind, price, name, sponsoredLabel, selected, className, ...props }: ComponentProps<"button"> & {
  kind: MarkerKind; price: string; name: string; sponsoredLabel?: string; selected?: boolean;
}) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx("grid min-h-11 place-items-center", selected && "z-10", className)}
      {...props}
    >
      <span className={cx("rounded-full border px-3 py-1 text-center text-sm leading-tight font-semibold whitespace-nowrap shadow-card transition-transform", kinds[kind], selected && "scale-110 ring-2 ring-accent")}>
        <span className="sr-only">{name}, </span>
        {price}
        {kind !== "standard" && <span className="block text-[0.6875rem] font-medium">{sponsoredLabel}</span>}
      </span>
    </button>
  );
}

/** Sits beside a pin and stands for the ones hidden behind it. */
export function MoreMarker({ count, label, onClick }: { count: number; label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} aria-label={label} className="absolute top-1/2 left-full -ml-1.5 grid size-9 -translate-y-1/2 place-items-center">
      <span className="grid h-6 min-w-6 place-items-center rounded-full border border-control bg-canvas px-1 text-xs font-semibold shadow-card">+{count}</span>
    </button>
  );
}
