"use client";

import { SlidersHorizontal } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FilterPanel, type FilterOptions } from "@/components/discovery/filter-panel";
import { useFilters } from "@/components/discovery/use-filters";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { activeFilterCount } from "@/lib/filters";

export function FilterButton({ className, ...options }: FilterOptions & { className?: string }) {
  const t = useTranslations("filters");
  const [open, setOpen] = useState(false);
  const count = activeFilterCount(useFilters().filters);
  return (
    <>
      <Button variant="secondary" aria-haspopup="dialog" className={className} onClick={() => setOpen(true)}>
        <SlidersHorizontal aria-hidden className="size-4" />{t("title")}
        {count > 0 && <span className="grid size-5 place-items-center rounded-full bg-ink text-xs text-white">{count}</span>}
      </Button>
      {open && (
        <Dialog title={t("title")} onClose={() => setOpen(false)}>
          <FilterPanel {...options} />
          <Button className="mt-4 w-full" onClick={() => setOpen(false)}>{t("done")}</Button>
        </Dialog>
      )}
    </>
  );
}
