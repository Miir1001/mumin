import { Distance } from "@/components/business/distance";
import { ListingBadges } from "@/components/business/listing-badges";
import { OpenStatus } from "@/components/business/open-status";
import { PreviewTrigger } from "@/components/business/preview-provider";
import { LowestPrice } from "@/components/business/price";
import { Seen } from "@/components/business/tracking";
import { FavoriteButton } from "@/components/favorites/favorite-button";
import { Photo } from "@/components/ui/photo";
import { Rating } from "@/components/ui/rating";
import { cx } from "@/lib/cx";
import type { Business } from "@/types/business";

/** Standard listing card: homepage, Explore, Favorites and map results. */
export function BusinessCard({ business, large }: { business: Business; large?: boolean }) {
  return (
    <article className={cx("group relative flex flex-col", large && "h-full")}>
      <Seen business={business} />
      <div className={cx("relative overflow-hidden rounded-card", large ? "min-h-64 flex-1 sm:min-h-80" : "aspect-[4/3]")}>
        <Photo
          src={business.coverUrl}
          category={business.category}
          sizes={large ? "(min-width: 1024px) 50rem, 92vw" : "(min-width: 1024px) 20rem, (min-width: 640px) 45vw, 80vw"}
          className="transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute top-3 left-3 flex gap-1.5"><ListingBadges business={business} /></div>
      </div>
      <FavoriteButton target={{ business: business.slug }} name={business.name} className="absolute top-2 right-2 z-10" />
      <div className="pt-3.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className={cx("leading-snug font-semibold", large ? "text-xl" : "text-[1.0625rem]")}><PreviewTrigger business={business} /></h3>
          <span className="pt-0.5">{!(business.isUnclaimed && business.rating === null) && <Rating value={business.rating} count={business.reviewCount} />}</span>
        </div>
        <p className="mt-1 text-sm text-muted">
          {business.categoryName}, {business.districtName}, <Distance km={business.distanceKm} />
        </p>
        <p className="mt-2 flex items-center justify-between gap-3 text-sm">
          <span className="font-medium"><LowestPrice services={business.services} /></span>
          <OpenStatus hours={business.hours} />
        </p>
      </div>
    </article>
  );
}

export function BusinessCardSkeleton() {
  return (
    <div aria-hidden className="animate-pulse">
      <div className="aspect-[4/3] rounded-card bg-line" />
      <div className="mt-4 h-4 w-2/3 rounded bg-line" />
      <div className="mt-3 h-3 w-1/2 rounded bg-line" />
      <div className="mt-3 h-3 w-1/3 rounded bg-line" />
    </div>
  );
}
