import { useTranslations } from "next-intl";
import { Distance } from "@/components/business/distance";
import { ListingBadges } from "@/components/business/listing-badges";
import { OpenStatus } from "@/components/business/open-status";
import { OpeningHours } from "@/components/business/opening-hours";
import { ServiceList } from "@/components/business/service-list";
import { Photo } from "@/components/ui/photo";
import { Rating } from "@/components/ui/rating";
import type { Business } from "@/types/business";

/** Compact profile. Used in the homepage dialog and, later, the map sheet. */
export function BusinessPreview({ business }: { business: Business }) {
  const t = useTranslations();
  return (
    <div>
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl">
        <Photo name={business.photo} category={business.category} sizes="(min-width: 640px) 30rem, 92vw" />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Rating value={business.rating} count={business.reviewCount} />
        <OpenStatus hours={business.hours} />
        <ListingBadges business={business} />
      </div>
      <p className="mt-2 text-muted">
        {t(`categories.${business.category}`)}, {t(`districts.${business.district}`)}, <Distance to={business.location} />
      </p>
      <h3 className="mt-6 mb-1 font-semibold">{t("preview.services")}</h3>
      <ServiceList services={business.services} />
      <h3 className="mt-6 mb-1 font-semibold">{t("preview.hours")}</h3>
      <OpeningHours hours={business.hours} />
      {business.isSample && <p className="mt-6 rounded-xl bg-surface px-4 py-3 text-sm text-muted">{t("preview.note")}</p>}
    </div>
  );
}
