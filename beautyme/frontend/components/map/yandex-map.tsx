import { useLocale } from "next-intl";
import { yandexWidget } from "@/lib/map-links";
import type { Coordinates } from "@/types/business";

/** Yandex's own map with a pin on one place. */
export function YandexMap({ label, at }: { label: string; at: Coordinates }) {
  return (
    <iframe
      src={yandexWidget(at, useLocale())}
      title={label}
      loading="lazy"
      allowFullScreen
      referrerPolicy="strict-origin-when-cross-origin"
      className="block h-80 w-full rounded-card border border-line bg-surface sm:h-96"
    />
  );
}
