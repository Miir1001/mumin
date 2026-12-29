"use client";

import { useTranslations } from "next-intl";
import { createContext, useContext, useState, type ReactNode } from "react";
import { BusinessPreview } from "@/components/business/business-preview";
import { Dialog } from "@/components/ui/dialog";
import { cx } from "@/lib/cx";
import { track } from "@/lib/track";
import type { Business } from "@/types/business";

/** Override with a different handler to change what opening a listing does. */
export const PreviewContext = createContext<(business: Business) => void>(() => {});

export function PreviewProvider({ children }: { children: ReactNode }) {
  const [business, setBusiness] = useState<Business | null>(null);
  return (
    <PreviewContext value={setBusiness}>
      {children}
      {business && (
        <Dialog title={business.name} onClose={() => setBusiness(null)} className="sm:max-w-lg">
          <BusinessPreview business={business} />
        </Dialog>
      )}
    </PreviewContext>
  );
}

/**
 * The business name as a button whose hit area covers the nearest positioned
 * ancestor, so the whole card is clickable with a single tab stop.
 */
export function PreviewTrigger({ business, className }: { business: Business; className?: string }) {
  const open = useContext(PreviewContext);
  const t = useTranslations("preview");
  return (
    <button
      type="button"
      onClick={() => { track(business, "PREVIEW"); open(business); }}
      aria-label={t("openLabel", { name: business.name })}
      className={cx("text-left after:absolute after:inset-0 after:rounded-card focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-4 focus-visible:after:outline-ink", className)}
    >
      {business.name}
    </button>
  );
}
