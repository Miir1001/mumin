import { ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";
import { googleMapsSearch, yandexMapsSearch } from "@/lib/map-links";
import type { Business } from "@/types/business";

/** Says where the facts come from, and leads to the photos and reviews that belong to other sites. */
export function Unclaimed({ business, className }: { business: Business; className?: string }) {
  const t = useTranslations("unclaimed");
  return (
    <div className={cx("rounded-card bg-surface p-5 text-sm", className)}>
      <ul className="-mt-2 mb-2">
        {([["google", googleMapsSearch], ["yandex", yandexMapsSearch]] as const).map(([key, link]) => (
          <li key={key}>
            <a href={link(business)} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 font-medium underline-offset-4 hover:underline">
              <ExternalLink aria-hidden className="size-4 shrink-0" />{t(key)}
            </a>
          </li>
        ))}
      </ul>
      <p className="text-muted">{t("note")}</p>
      <p className="mt-3"><Link href="/business/register" className="font-medium underline underline-offset-4">{t("claim")}</Link></p>
      <p className="mt-3 text-muted">{t("source")}</p>
    </div>
  );
}
