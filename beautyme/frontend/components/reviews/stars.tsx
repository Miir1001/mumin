import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";

/** The rating one person gave. */
export function Stars({ value }: { value: number }) {
  const t = useTranslations("reviews");
  return (
    <span className="inline-flex gap-0.5">
      <span className="sr-only">{t("stars", { stars: value })}</span>
      {[1, 2, 3, 4, 5].map((n) => <Star key={n} aria-hidden className={cx("size-4", n <= value ? "fill-accent text-accent" : "text-control")} />)}
    </span>
  );
}
