"use client";

import { SelectField } from "@/components/ui/field";
import { usePathname, useRouter } from "@/i18n/navigation";

/** Switches a dashboard page to another business. */
export function BusinessPicker({ label, selected, businesses, query = {} }: {
  label: string; selected: number; businesses: { business_id: number; business_name: string }[];
  /** Kept in the address. */
  query?: Record<string, string>;
}) {
  const router = useRouter();
  const pathname = usePathname();
  if (businesses.length < 2) return null;
  return (
    <div className="w-full sm:w-72">
      <SelectField label={label} value={selected} onChange={(e) => router.push({ pathname, query: { ...query, business: e.target.value } })}>
        {businesses.map((b) => <option key={b.business_id} value={b.business_id}>{b.business_name}</option>)}
      </SelectField>
    </div>
  );
}
