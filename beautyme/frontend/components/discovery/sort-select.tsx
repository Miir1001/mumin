"use client";

import { useTranslations } from "next-intl";
import { useFilters } from "@/components/discovery/use-filters";
import { SelectField } from "@/components/ui/field";
import { SORTS, type SortKey } from "@/lib/filters";

export function SortSelect({ applied }: { applied: SortKey }) {
  const t = useTranslations("sort");
  const { update } = useFilters();
  return (
    <SelectField label={t("label")} value={applied} onChange={(e) => update({ sort: e.target.value as SortKey })}>
      {SORTS.map((key) => <option key={key} value={key}>{t(key)}</option>)}
    </SelectField>
  );
}
