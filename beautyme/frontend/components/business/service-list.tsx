import { useTranslations } from "next-intl";
import { cx } from "@/lib/cx";
import { Price } from "@/components/business/price";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";
import type { BusinessService } from "@/types/business";

/** With `bookAt`, the business, each service gets a link that starts a booking. */
export function ServiceList({ services, bookAt }: { services: BusinessService[]; bookAt?: string }) {
  const booking = useTranslations("booking");
  const t = useTranslations("common");
  return (
    <ul className="divide-y divide-line">
      {services.map((s) => (
        <li key={s.id} className={cx("flex justify-between gap-4 py-3", bookAt ? "items-center" : "items-baseline")}>
          <span>
            {s.name}
            <span className="ml-2 text-sm whitespace-nowrap text-muted">{t("minutes", { count: s.minutes })}</span>
            {s.description && <span className="mt-0.5 block text-sm text-muted">{s.description}</span>}
          </span>
          <span className="flex shrink-0 items-center gap-3 font-medium max-sm:flex-col max-sm:items-end max-sm:gap-1.5">
            <Price value={s.price} />
            {bookAt && <Link href={`/booking?business=${bookAt}&service=${s.id}`} aria-label={`${booking("short")}: ${s.name}`} className={buttonClasses("secondary", "sm")}>{booking("short")}</Link>}
          </span>
        </li>
      ))}
    </ul>
  );
}
