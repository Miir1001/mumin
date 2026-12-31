import { useLocale, useTranslations } from "next-intl";
import { formatDecimal } from "@/lib/format";

export function Distance({ km }: { km: number }) {
  const t = useTranslations("common");
  return <span className="whitespace-nowrap tabular-nums">{t("km", { value: formatDecimal(km, useLocale()) })}</span>;
}
