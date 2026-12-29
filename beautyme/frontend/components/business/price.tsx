import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";
import type { BusinessService } from "@/types/business";

export function Price({ value, from }: { value: number; from?: boolean }) {
  const t = useTranslations("common");
  const price = t("price", { amount: formatNumber(value, useLocale()) });
  return <span className="whitespace-nowrap tabular-nums">{from ? t("from", { price }) : price}</span>;
}

export function LowestPrice({ services }: { services: BusinessService[] }) {
  if (services.length === 0) return null;
  return <Price value={Math.min(...services.map((s) => s.price))} from />;
}
