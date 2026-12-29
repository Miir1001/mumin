import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { weekdayOf } from "@/lib/format";
import type { BusinessService } from "@/types/business";
import type { Availability } from "@/types/customer";

/** The first free times for the first service. One tap leads to the filled-in booking. */
export function NextTimes({ slug, service, days }: { slug: string; service: BusinessService; days: Availability["days"] }) {
  const t = useTranslations("booking");
  const names = useTranslations("days");
  const first = days.find((d) => d.times.length > 0);
  if (!first) return null;
  const day = `${names(String(weekdayOf(first.date)) as "0")} ${first.date.slice(8)}.${first.date.slice(5, 7)}`;
  return (
    <div className="rounded-card bg-surface p-5">
      <p className="font-semibold">{t("next")}</p>
      <p className="text-sm break-words text-muted">{t("nextFor", { service: service.name, day })}</p>
      <ul className="mt-3 grid grid-cols-4 gap-2">
        {first.times.slice(0, 4).map((time) => (
          <li key={time}>
            <Link href={`/booking?${new URLSearchParams({ business: slug, service: String(service.id), time })}`} className="grid min-h-11 place-items-center rounded-lg border border-control bg-canvas text-sm font-medium tabular-nums hover:border-ink">{time.slice(11, 16)}</Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
