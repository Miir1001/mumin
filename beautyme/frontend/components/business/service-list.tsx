import { useTranslations } from "next-intl";
import { Price } from "@/components/business/price";
import type { BusinessService } from "@/types/business";

export function ServiceList({ services }: { services: BusinessService[] }) {
  const t = useTranslations("common");
  return (
    <ul className="divide-y divide-line">
      {services.map((s) => (
        <li key={s.id} className="flex items-baseline justify-between gap-4 py-3">
          <span>
            {s.name}
            <span className="ml-2 text-sm whitespace-nowrap text-muted">{t("minutes", { count: s.minutes })}</span>
            {s.description && <span className="mt-0.5 block text-sm text-muted">{s.description}</span>}
          </span>
          <span className="font-medium"><Price value={s.price} /></span>
        </li>
      ))}
    </ul>
  );
}
