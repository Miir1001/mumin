"use client";

import { useSearchParams } from "next/navigation";
import { useRouter } from "@/i18n/navigation";
import { CATEGORY_IDS } from "@/lib/categories";
import { DISTRICTS } from "@/lib/locations";
import type { DiscoveryFilters, SortKey } from "@/lib/search";

const SORTS: SortKey[] = ["nearest", "rating", "price"];

const pick = <T extends string>(value: string | null, allowed: readonly T[]): T | null =>
  allowed.find((item) => item === value) ?? null;

/** Discovery filters live in the URL, so results can be shared and Back works. */
export function useDiscovery() {
  const params = useSearchParams();
  const router = useRouter();

  const filters: DiscoveryFilters = {
    query: params.get("q") ?? "",
    category: pick(params.get("category"), CATEGORY_IDS),
    district: pick(params.get("district"), DISTRICTS),
    openNow: params.get("open") === "1",
    sort: pick(params.get("sort"), SORTS) ?? "nearest",
  };

  const update = (changes: Partial<DiscoveryFilters>) => {
    const next = { ...filters, ...changes };
    const search = new URLSearchParams();
    if (next.query) search.set("q", next.query);
    if (next.category) search.set("category", next.category);
    if (next.district) search.set("district", next.district);
    if (next.openNow) search.set("open", "1");
    if (next.sort !== "nearest") search.set("sort", next.sort);
    const text = search.toString();
    router.push(text ? `/?${text}` : "/", { scroll: false });
  };

  return { filters, update };
}

export function scrollToResults() {
  document.getElementById("results")?.scrollIntoView();
}
