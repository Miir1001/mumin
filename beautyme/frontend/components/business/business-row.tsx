import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ListingBadges } from "@/components/business/listing-badges";
import { PreviewTrigger } from "@/components/business/preview-provider";
import { Price } from "@/components/business/price";
import { Photo } from "@/components/ui/photo";
import { Rating } from "@/components/ui/rating";
import { lowestPrice } from "@/lib/search";
import type { Business } from "@/types/business";

/** Dense horizontal listing: rankings, map side panel, dashboards. */
export function BusinessRow({ business, rank, aside }: { business: Business; rank?: number; aside?: ReactNode }) {
  const t = useTranslations();
  return (
    <article className="relative flex items-center gap-4 py-4">
      {rank !== undefined && <span aria-hidden className="w-6 text-2xl font-semibold text-accent-deep tabular-nums">{rank}</span>}
      <div className="relative size-18 shrink-0 overflow-hidden rounded-xl">
        <Photo name={business.photo} category={business.category} sizes="72px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="leading-snug font-semibold"><PreviewTrigger business={business} /></h3>
          {aside ?? <Rating value={business.rating} count={business.reviewCount} />}
        </div>
        <p className="mt-0.5 text-sm text-muted">{t(`districts.${business.district}`)}, <Price value={lowestPrice(business)} from /></p>
        <div className="mt-1.5 flex flex-wrap gap-1.5"><ListingBadges business={business} /></div>
      </div>
    </article>
  );
}
