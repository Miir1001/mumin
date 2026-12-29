import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { BusinessCard } from "@/components/business/business-card";
import { FavoriteButton } from "@/components/favorites/favorite-button";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { toBusiness, type ApiBusiness } from "@/lib/api";
import { formatPhone } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";
import type { SavedSpecialist } from "@/types/customer";

type Props = PageProps<"/[locale]/favorites">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "favorites" });
  return { title: t("title") };
}

export default async function Favorites({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, booking, visits, data] = await Promise.all([
    getTranslations("favorites"), getTranslations("booking"), getTranslations("visits"),
    ownerRequest<{ businesses: (ApiBusiness & { phone: string; can_book: boolean })[]; employees: SavedSpecialist[] }>("customer/favorites", locale, "/favorites"),
  ]);
  const { businesses = [], employees = [] } = data ?? {};
  const heading = "mb-5 text-2xl font-semibold tracking-[-0.02em]";
  return (
    <div className="shell py-8 lg:py-12">
      <h1 className="mb-8 text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">{t("title")}</h1>
      {businesses.length + employees.length === 0 && (
        <StateMessage headingLevel="h2" kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={<Link href="/explore" className={buttonClasses("primary")}>{visits("find")}</Link>} />
      )}
      {businesses.length > 0 && (
        <section>
          <h2 className={heading}>{t("businesses")}</h2>
          <ul className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {businesses.map((b) => (
              <li key={b.slug}>
                <BusinessCard business={toBusiness(b, locale)} />
                <div className="mt-3 flex flex-wrap gap-2">
                  {b.can_book && <Link href={`/booking?business=${b.slug}`} aria-label={`${booking("short")}: ${b.name}`} className={buttonClasses("primary", "sm")}>{booking("short")}</Link>}
                  {b.phone && <a href={`tel:${b.phone}`} className={buttonClasses("secondary", "sm")}>{formatPhone(b.phone)}</a>}
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      {employees.length > 0 && (
        <section className="mt-14">
          <h2 className={heading}>{t("people")}</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {employees.map((e) => (
              <li key={e.id} className="relative flex items-start justify-between gap-2 rounded-card border border-line p-5">
                <div className="min-w-0">
                  <h3 className="font-semibold break-words">{e.name}</h3>
                  <p className="break-words text-muted">{e.specialty && `${e.specialty}, `}<Link href={`/business/${e.business_slug}`} className="underline underline-offset-4">{e.business_name}</Link></p>
                  <Link href={`/booking?business=${e.business_slug}&employee=${e.id}`} aria-label={`${booking("short")}: ${e.name}`} className={buttonClasses("secondary", "sm", "mt-4")}>{booking("short")}</Link>
                </div>
                <FavoriteButton target={{ employee: e.id }} name={e.name} className="-mt-2 -mr-2" />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
