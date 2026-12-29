import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

export type MarkerKind = "standard" | "premium" | "sponsored";

const kinds: Record<MarkerKind, string> = {
  standard: "border-control bg-canvas text-ink",
  premium: "border-ink bg-ink text-white",
  sponsored: "border-premium-deep bg-premium-soft text-premium-deep",
};

/**
 * Price marker for MapLibre's HTML markers. Sponsored markers carry a text
 * label as well as a color so paid pins are never mistaken for organic ones.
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
        {kind === "sponsored" && <span className="block text-[0.6875rem] font-medium">{sponsoredLabel}</span>}
      </span>
    </button>
  );
}
