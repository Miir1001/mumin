"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { withNext } from "@/lib/safe-next";

export type FavoriteTarget = { business: string } | { employee: number };

const keyOf = (target: FavoriteTarget) => ("business" in target ? `b${target.business}` : `e${target.employee}`);

const FavoritesContext = createContext<{
  isSaved: (target: FavoriteTarget) => boolean;
  /** False when it did not work. */
  toggle: (target: FavoriteTarget) => Promise<boolean>;
  isHidden: boolean;
}>({ isSaved: () => false, toggle: async () => false, isHidden: true });

export const useFavorites = () => useContext(FavoritesContext);

/** Knows what the visitor saved, for every heart on the page. */
export function FavoritesProvider({ access, children }: { access: "none" | "guest" | "member"; children: ReactNode }) {
  const [saved, setSaved] = useState<ReadonlySet<string>>(new Set());
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (access !== "member") return;
    let active = true;
    send<{ businesses: string[]; employees: number[] }>("GET", "customer/favorites?ids=1").then((found) => {
      if (active) setSaved(new Set([...found.businesses.map((b) => `b${b}`), ...found.employees.map((e) => `e${e}`)]));
    }, () => undefined);
    return () => { active = false; };
  }, [access]);

  const toggle = useCallback(async (target: FavoriteTarget) => {
    if (access === "guest") {
      router.push(withNext("/login", `${pathname}${window.location.search}`));
      return true;
    }
    const key = keyOf(target);
    const adding = !saved.has(key);
    const change = (add: boolean) => setSaved((before) => {
      const after = new Set(before);
      if (add) after.add(key); else after.delete(key);
      return after;
    });
    change(adding);
    try {
      await send(adding ? "POST" : "DELETE", "customer/favorites", target);
      return true;
    } catch {
      change(!adding);
      return false;
    }
  }, [access, saved, router, pathname]);

  const value = useMemo(() => ({
    isSaved: (target: FavoriteTarget) => saved.has(keyOf(target)), toggle, isHidden: access === "none",
  }), [saved, toggle, access]);
  return <FavoritesContext value={value}>{children}</FavoritesContext>;
}
