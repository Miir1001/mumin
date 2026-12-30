import { AtSign, CalendarPlus, Globe, Navigation, Phone, Send } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { FavoriteButton } from "@/components/favorites/favorite-button";
import { Link } from "@/i18n/navigation";
import { ListingBadges } from "@/components/business/listing-badges";
import { OpenStatus } from "@/components/business/open-status";
import { OpeningHours } from "@/components/business/opening-hours";
import { ContactLink } from "@/components/business/tracking";
import { Unclaimed } from "@/components/business/unclaimed";
import { ServiceList } from "@/components/business/service-list";
import { GooglePlace } from "@/components/profile/google-place";
import { LocationMap } from "@/components/map/location-map";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { Rating } from "@/components/ui/rating";
import { formatDate, formatPhone } from "@/lib/format";
import type { BusinessProfile as Profile } from "@/types/business";

/** The public page of a business. Also the preview owners see before publishing. */
export function BusinessProfile({ business, headingLevel: Heading = "h1", nextTimes, reviews, report }: {
  business: Profile; headingLevel?: "h1" | "h2"; nextTimes?: ReactNode; reviews?: ReactNode; report?: ReactNode;
}) {
  const booking = useTranslations("booking");
  const canBook = business.acceptsBookings && business.services.length > 0;
  const t = useTranslations("profile");
  const preview = useTranslations("preview");
  const { lat, lng } = business.location;
  const Sub = Heading === "h1" ? "h2" : "h3";
  const title = "mb-3 text-xl font-semibold tracking-[-0.01em]";
  const links = [
    business.telegram && { kind: "TELEGRAM" as const, icon: Send, label: "Telegram", href: `https://t.me/${business.telegram}` },
    business.instagram && { kind: "INSTAGRAM" as const, icon: AtSign, label: "Instagram", href: `https://www.instagram.com/${business.instagram}/` },
    business.website && { kind: "WEBSITE" as const, icon: Globe, label: business.website.startsWith("https://www.facebook.com/") ? "Facebook" : t("website"), href: business.website },
  ].filter((link) => link !== "");

  return (
    <article>
      {(business.coverUrl || !business.isUnclaimed) && (
        <div className="relative aspect-[16/9] overflow-hidden rounded-card sm:aspect-[21/9]">
          <Photo src={business.coverUrl} category={business.category} sizes="(min-width: 1280px) 78rem, 95vw" eager />
        </div>
      )}
      <div className="mt-6 grid gap-x-14 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <header className="flex gap-4 sm:gap-5">
          {business.logoUrl && (
            <span className="relative size-16 shrink-0 overflow-hidden rounded-2xl border border-line bg-canvas sm:size-20">
              <Photo src={business.logoUrl} category={business.category} sizes="160px" eager />
            </span>
          )}
          <div className="min-w-0">
            <Heading className="text-3xl font-semibold tracking-[-0.03em] break-words sm:text-4xl">{business.name}</Heading>
            <p className="mt-2 text-muted">{business.categoryName}, {business.districtName}, {business.cityName}</p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
              {!(business.isUnclaimed && business.rating === null) && <Rating value={business.rating} count={business.reviewCount} />}
              <OpenStatus hours={business.hours} />
              <ListingBadges business={business} />
            </div>
          </div>
        </header>
        <div className="lg:row-span-2">
          <section aria-label={t("contact")} className="grid gap-3 lg:sticky lg:top-24">
            {canBook && <Link href={`/booking?business=${business.slug}`} className={buttonClasses("primary", "lg")}><CalendarPlus aria-hidden className="size-4.5" />{booking("action")}</Link>}
            {nextTimes}
            {business.phone && (
              <ContactLink slug={business.slug} kind="PHONE" href={`tel:${business.phone}`} className={buttonClasses(canBook ? "secondary" : "primary", "lg")}><Phone aria-hidden className="size-4.5" />{formatPhone(business.phone)}</ContactLink>
            )}
            <ContactLink slug={business.slug} kind="DIRECTIONS" href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "lg")}>
              <Navigation aria-hidden className="size-4.5" />{preview("directions")}
            </ContactLink>
            {Heading === "h1" && <FavoriteButton withText target={{ business: business.slug }} name={business.name} />}
            {links.length > 0 && (
              <ul className="flex flex-wrap gap-x-5">
                {links.map(({ kind, icon: Icon, label, href }) => (
                  <li key={label}>
                    {/* Owner-supplied links: no ranking credit and no access to this tab. */}
                    <ContactLink slug={business.slug} kind={kind} href={href} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex min-h-11 items-center gap-2 font-medium underline-offset-4 hover:underline">
                      <Icon aria-hidden className="size-4" />{label}
                    </ContactLink>
                  </li>
                ))}
              </ul>
            )}
            {business.isUnclaimed ? <Unclaimed business={business} className="mt-3" /> : (
              <div className="mt-3 rounded-card bg-surface p-5">
                <Sub className="font-semibold">{preview("hours")}</Sub>
                <OpeningHours hours={business.hours} />
              </div>
            )}
            {business.isSample && <p className="rounded-xl bg-surface px-4 py-3 text-sm text-muted">{preview("note")}</p>}
          </section>
        </div>
        <div className="grid min-w-0 gap-12">
          {business.isUnclaimed && business.googlePlaceId && <GooglePlace id={business.googlePlaceId} />}
          {business.description && <p className="max-w-[65ch] text-lg leading-relaxed break-words whitespace-pre-line">{business.description}</p>}
          {business.offers.length > 0 && (
            <section>
              <Sub className={title}>{t("offers")}</Sub>
              <ul className="grid gap-3 sm:grid-cols-2">
                {business.offers.map((offer) => (
                  <li key={offer.id} className="rounded-card bg-accent-soft p-5">
                    <p className="font-semibold break-words">{offer.title}</p>
                    {offer.text && <p className="mt-1 break-words whitespace-pre-line">{offer.text}</p>}
                    <p className="mt-2 text-sm text-accent-deep">{t("offerUntil", { date: formatDate(offer.validUntil) })}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {!(business.isUnclaimed && business.services.length === 0) && (
            <section>
              <Sub className={title}>{preview("services")}</Sub>
              <ServiceList services={business.services} bookAt={canBook ? business.slug : undefined} />
            </section>
          )}
          {business.employees.length > 0 && (
            <section>
              <Sub className={title}>{t("team")}</Sub>
              <ul className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
                {business.employees.map((e) => (
                  <li key={e.id} className="relative flex items-start justify-between gap-2 border-t border-line pt-3">
                    <div className="min-w-0">
                      <p className="font-medium break-words">{e.name}</p>
                      {e.specialty && <p className="text-sm break-words text-muted">{e.specialty}</p>}
                    </div>
                    <FavoriteButton target={{ employee: e.id }} name={e.name} className="-mt-2" />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {business.photos.length > 0 && (
            <section>
              <Sub className={title}>{t("photos")}</Sub>
              <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {business.photos.map((src, i) => (
                  <li key={src}>
                    <a href={src} target="_blank" rel="noopener" className="relative block aspect-square overflow-hidden rounded-xl">
                      <Photo src={src} category={business.category} alt={t("photo", { number: i + 1, name: business.name })} sizes="(min-width: 1024px) 18rem, 45vw" />
                    </a>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <section>
            <Sub className={title}>{t("location")}</Sub>
            {business.address && <p className="mb-4 text-muted">{business.address}, {business.districtName}, {business.cityName}</p>}
            <LocationMap label={t("mapLabel", { name: business.name })} at={business.location} />
          </section>
          {!(business.isUnclaimed && business.rating === null) && reviews}
          {report && <div>{report}</div>}
        </div>
      </div>
    </article>
  );
}
