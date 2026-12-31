import { Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { formatDecimal, formatNumber } from "@/lib/format";

export function Rating({ value, count }: { value: number | null; count: number }) {
  const t = useTranslations("common");
  const locale = useLocale();
  if (value === null) return <span className="text-sm whitespace-nowrap text-muted">{t("noReviews")}</span>;
  const rating = formatDecimal(value, locale);
  const reviews = formatNumber(count, locale);
  return (
    <span className="inline-flex items-center gap-1 text-sm whitespace-nowrap tabular-nums">
      <Star aria-hidden className="size-3.5 fill-accent text-accent" />
      <span className="sr-only">{t("ratingLabel", { rating, count: reviews })}</span>
      <span aria-hidden className="font-semibold">{rating}</span>
      <span aria-hidden className="text-muted">({reviews})</span>
    </span>
  );
}
