import { useLocale, useTranslations } from "next-intl";
import { formatNumber } from "@/lib/format";

export function Price({ value, from }: { value: number; from?: boolean }) {
  const t = useTranslations("common");
  const price = t("price", { amount: formatNumber(value, useLocale()) });
  return <span className="whitespace-nowrap tabular-nums">{from ? t("from", { price }) : price}</span>;
}
