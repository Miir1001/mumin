import type { ReactNode } from "react";
import { cx } from "@/lib/cx";

export type BadgeTone = "neutral" | "accent" | "premium" | "success" | "warning" | "error";

const tones: Record<BadgeTone, string> = {
  neutral: "bg-surface text-muted",
  accent: "bg-accent-soft text-accent-deep",
  premium: "bg-premium-soft text-premium-deep",
  success: "bg-success-soft text-success-deep",
  warning: "bg-warning-soft text-warning-deep",
  error: "bg-error-soft text-error-deep",
};

export function Badge({ tone = "neutral", className, children }: {
  tone?: BadgeTone; className?: string; children: ReactNode;
}) {
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}
