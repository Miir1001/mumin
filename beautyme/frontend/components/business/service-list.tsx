import { useTranslations } from "next-intl";
import { Price } from "@/components/business/price";
import type { BusinessService } from "@/types/business";

export function ServiceList({ services }: { services: BusinessService[] }) {
  const t = useTranslations();
  return (
    <ul className="divide-y divide-line">
      {services.map((s) => (
        <li key={s.id} className="flex items-baseline justify-between gap-4 py-3">
          <span>
            {t(`services.${s.id}`)}
            <span className="ml-2 text-sm whitespace-nowrap text-muted">{t("common.minutes", { count: s.minutes })}</span>
          </span>
          <span className="font-medium"><Price value={s.price} /></span>
        </li>
      ))}
    </ul>
  );
}
