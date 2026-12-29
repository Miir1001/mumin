import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { ReviewDialog } from "@/components/reviews/review-dialog";
import { Stars } from "@/components/reviews/stars";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { OwnReview } from "@/types/customer";

type Props = PageProps<"/[locale]/account/reviews">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "customer" });
  return { title: t("reviews") };
}

const tones: Record<OwnReview["status"], BadgeTone> = { PENDING: "warning", PUBLISHED: "success", HIDDEN: "error" };

export default async function CustomerReviews({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/account/reviews";
  const { page } = await firstValues(searchParams);
  const [t, customer, visits, data] = await Promise.all([
    getTranslations("reviews"), getTranslations("customer"), getTranslations("visits"),
    ownerRequest<Page<OwnReview>>("customer/reviews", locale, path, { page, page_size: "12" }),
  ]);
  const reviews = data?.results ?? [];
  return (
    <div className="max-w-4xl">
      <h1 className="mb-6 text-3xl font-semibold tracking-[-0.03em]">{customer("reviews")}</h1>
      {reviews.length === 0 && (
        <div className="rounded-card border border-line">
          <StateMessage headingLevel="h2" kind="empty" title={t("mineEmpty")} body={t("mineEmptyBody")} action={<Link href="/account/bookings?when=past" className={buttonClasses("secondary")}>{t("pastBookings")}</Link>} />
        </div>
      )}
      <ul className="grid gap-4">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-card border border-line p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 className="font-semibold break-words"><Link href={`/business/${r.business_slug}`} className="underline-offset-4 hover:underline">{r.business_name}</Link></h2>
              <Stars value={r.rating} /><Badge tone={tones[r.status]}>{t(`status.${r.status}`)}</Badge>
            </div>
            <p className="mt-0.5 text-sm text-muted">{formatDate(r.created_at)}</p>
            {r.text && <p className="mt-2 break-words whitespace-pre-line">{r.text}</p>}
            {r.review_note && r.status === "HIDDEN" && <p className="mt-2 text-sm text-muted">{visits("reason", { note: r.review_note })}</p>}
            {r.reply && <div className="mt-3 rounded-xl bg-surface px-4 py-3"><p className="text-sm font-medium">{t("reply")}</p><p className="mt-0.5 break-words whitespace-pre-line">{r.reply}</p></div>}
            {r.status !== "HIDDEN" && (
              <div className="mt-4 flex flex-wrap gap-2">
                <ReviewDialog name={r.business_name} review={r} />
                <FormDialog method="DELETE" path={`customer/reviews/${r.id}`} trigger={t("remove")} title={t("removeTitle", { name: r.business_name })} body={t("removeBody")} confirm={t("remove")} />
              </div>
            )}
          </li>
        ))}
      </ul>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} />}
    </div>
  );
}
