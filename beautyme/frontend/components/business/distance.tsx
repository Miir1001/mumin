"use client";

import { useLocale, useTranslations } from "next-intl";
import { useOrigin } from "@/components/home/origin-provider";
import { formatDecimal } from "@/lib/format";
import { distanceKm } from "@/lib/locations";
import type { Coordinates } from "@/types/business";

export function Distance({ to }: { to: Coordinates }) {
  const t = useTranslations("common");
  const locale = useLocale();
  const { origin } = useOrigin();
  return <span className="whitespace-nowrap tabular-nums">{t("km", { value: formatDecimal(distanceKm(origin, to), locale) })}</span>;
}
