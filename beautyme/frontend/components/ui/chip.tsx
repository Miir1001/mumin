import type { ComponentProps } from "react";
import { cx } from "@/lib/cx";

/** Toggle filter. State is exposed to assistive tech through aria-pressed. */
export function Chip({ selected, className, ...props }: ComponentProps<"button"> & { selected: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      className={cx(
        "inline-flex min-h-10 shrink-0 snap-start items-center gap-2 rounded-full border px-4 text-sm font-medium whitespace-nowrap transition-colors",
        selected ? "border-ink bg-ink text-white" : "border-line bg-canvas hover:border-ink",
        className,
      )}
      {...props}
    />
  );
}
