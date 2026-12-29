"use client";

import { LoaderCircle, LocateFixed, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useOrigin } from "@/components/discovery/origin-provider";
import { cx } from "@/lib/cx";

export function LocateButton({ className }: { className?: string }) {
  const t = useTranslations("search");
  const { origin, locating, locate, forget } = useOrigin();
  return (
    <button
      type="button"
      onClick={origin ? forget : locate}
      disabled={locating}
      aria-pressed={origin !== null}
      className={cx("inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-control px-2.5 text-sm font-medium text-accent-deep hover:bg-accent-soft", className)}
    >
      {locating ? <LoaderCircle aria-hidden className="size-4 animate-spin" /> : <LocateFixed aria-hidden className="size-4" />}
      <span aria-live="polite">{t(locating ? "locating" : origin ? "located" : "locate")}</span>
      {origin && !locating && <X aria-hidden className="size-3.5" />}
    </button>
  );
}

export function LocateProblem({ className }: { className?: string }) {
  const t = useTranslations("search");
  const { problem } = useOrigin();
  return <p role="status" className={cx("text-sm text-warning-deep empty:hidden", className)}>{problem && t(problem)}</p>;
}
