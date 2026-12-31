"use client";

import { Heart } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useFavorites, type FavoriteTarget } from "@/components/favorites/favorites-provider";
import { buttonClasses } from "@/components/ui/button";
import { cx } from "@/lib/cx";

/** The heart. `withText` is for the profile page, where there is room. */
export function FavoriteButton({ target, name, withText, className }: {
  target: FavoriteTarget; name: string; withText?: boolean; className?: string;
}) {
  const t = useTranslations("favorites");
  const { isSaved, toggle, isHidden } = useFavorites();
  const [failed, setFailed] = useState(false);
  if (isHidden) return null;
  const saved = isSaved(target);
  return (
    <>
      <button
        type="button"
        aria-pressed={saved}
        aria-label={withText ? undefined : t("add", { name })}
        onClick={async () => setFailed(!await toggle(target))}
        className={cx(withText ? buttonClasses("secondary", "lg") : "grid size-11 shrink-0 place-items-center rounded-full bg-canvas hover:bg-surface", className)}
      >
        <Heart aria-hidden className={cx("size-5", saved && "fill-accent text-accent")} />
        {withText && t(saved ? "saved" : "save")}
      </button>
      <span role="status" className={cx("text-sm text-error-deep", !failed && "sr-only", !withText && failed && "absolute top-14 right-2 z-10 rounded-md bg-canvas px-2 py-1")}>{failed && t("failed")}</span>
    </>
  );
}
