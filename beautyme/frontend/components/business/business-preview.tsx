import { Navigation } from "lucide-react";
import { useTranslations } from "next-intl";
import { Distance } from "@/components/business/distance";
import { ListingBadges } from "@/components/business/listing-badges";
import { ContactLink } from "@/components/business/tracking";
import { OpenStatus } from "@/components/business/open-status";
import { OpeningHours } from "@/components/business/opening-hours";
import { ServiceList } from "@/components/business/service-list";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { Rating } from "@/components/ui/rating";
import type { Business } from "@/types/business";

/** Compact profile. Used in the listing dialog and on the map. */
export function BusinessPreview({ business }: { business: Business }) {
  const t = useTranslations("preview");
  return (
    <div>
      <div className="relative aspect-[16/9] overflow-hidden rounded-xl">
        <Photo src={business.coverUrl} category={business.category} sizes="(min-width: 640px) 30rem, 92vw" />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <Rating value={business.rating} count={business.reviewCount} />
        <OpenStatus hours={business.hours} />
        <ListingBadges business={business} />
      </div>
      <p className="mt-2 text-muted">
        {business.categoryName}, {business.districtName}, <Distance km={business.distanceKm} />
      </p>
      <ContactLink
        slug={business.slug}
        kind="DIRECTIONS"
        href={`https://www.google.com/maps/dir/?api=1&destination=${business.location.lat},${business.location.lng}`}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses("secondary", "md", "mt-4 w-full")}
      >
        <Navigation aria-hidden className="size-4" />{t("directions")}
      </ContactLink>
      <Link href={`/business/${business.slug}`} className={buttonClasses("primary", "md", "mt-3 w-full")}>{t("profile")}</Link>
      <h3 className="mt-6 mb-1 font-semibold">{t("services")}</h3>
      <ServiceList services={business.services} />
      <h3 className="mt-6 mb-1 font-semibold">{t("hours")}</h3>
      <OpeningHours hours={business.hours} />
      {business.isSample && <p className="mt-6 rounded-xl bg-surface px-4 py-3 text-sm text-muted">{t("note")}</p>}
    </div>
  );
}
