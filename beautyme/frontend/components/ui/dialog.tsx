"use client";

import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useLayoutEffect, useRef, type ReactNode } from "react";
import { cx } from "@/lib/cx";

/** Modal on the native <dialog>: focus trap, Escape and inert page for free. */
export function Dialog({ title, onClose, children, className }: {
  title: string; onClose: () => void; children: ReactNode; className?: string;
}) {
  const t = useTranslations("common");
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  // Layout effect: cleanup must run before React removes the dialog, or the
  // browser loses track of the element that had focus.
  useLayoutEffect(() => {
    const dialog = ref.current;
    const opener = document.activeElement as HTMLElement | null;
    dialog?.showModal();
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
      dialog?.close();
      opener?.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      className={cx(
        "mx-auto mt-auto mb-0 max-h-[92dvh] w-full max-w-none overflow-hidden rounded-t-card bg-canvas text-ink shadow-float sm:my-auto sm:max-w-md sm:rounded-card",
        className,
      )}
    >
      <div className="flex max-h-[92dvh] flex-col">
        <header className="flex items-start justify-between gap-4 px-5 pt-5 pb-3 sm:px-6">
          <h2 id={titleId} className="pt-1.5 text-xl leading-snug font-semibold">{title}</h2>
          <button type="button" onClick={onClose} aria-label={t("close")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface">
            <X aria-hidden className="size-5" />
          </button>
        </header>
        <div className="overflow-y-auto px-5 pb-6 sm:px-6">{children}</div>
      </div>
    </dialog>
  );
}
