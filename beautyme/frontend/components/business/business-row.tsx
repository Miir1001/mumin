import { ListingBadges } from "@/components/business/listing-badges";
import { PreviewTrigger } from "@/components/business/preview-provider";
import { LowestPrice } from "@/components/business/price";
import { Seen } from "@/components/business/tracking";
import { Photo } from "@/components/ui/photo";
import { Rating } from "@/components/ui/rating";
import type { Business } from "@/types/business";

/** Dense horizontal listing: rankings, map side panel, dashboards. */
export function BusinessRow({ business, rank, onMap }: { business: Business; rank?: number; onMap?: boolean }) {
  return (
    <article className="relative flex items-center gap-4 py-4">
      <Seen business={business} as={onMap ? "MAP" : "APPEARANCE"} />
      {rank !== undefined && <span aria-hidden className="w-6 text-2xl font-semibold text-accent-deep tabular-nums">{rank}</span>}
      <div className="relative size-18 shrink-0 overflow-hidden rounded-xl">
        <Photo src={business.coverUrl} category={business.category} sizes="72px" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <h3 className="leading-snug font-semibold"><PreviewTrigger business={business} /></h3>
          {!(business.isUnclaimed && business.rating === null) && <Rating value={business.rating} count={business.reviewCount} />}
        </div>
        <p className="mt-0.5 text-sm text-muted">{business.districtName}{business.services.length > 0 && <>, <LowestPrice services={business.services} /></>}</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5"><ListingBadges business={business} /></div>
      </div>
    </article>
  );
}
