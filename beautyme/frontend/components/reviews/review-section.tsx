import { useLocale, useTranslations } from "next-intl";
import { ReportButton } from "@/components/reviews/report-button";
import { Stars } from "@/components/reviews/stars";
import { PageLinks } from "@/components/dashboard/page-links";
import { formatDate, formatDecimal } from "@/lib/format";
import type { Business } from "@/types/business";
import type { ReviewPage } from "@/types/customer";

/** Reviews on the public page: how the ratings are spread, then the texts. */
export function ReviewSection({ business, data, signedIn, canReport }: { business: Pick<Business, "slug" | "rating" | "isSample">; data: ReviewPage; signedIn: boolean; canReport: boolean }) {
  const t = useTranslations("reviews");
  const locale = useLocale();
  return (
    <section id="reviews" className="scroll-mt-24">
      <h2 className="mb-3 text-xl font-semibold tracking-[-0.01em]">{t("title")}</h2>
      {data.count === 0 ? <p className="text-muted">{t("none")}</p> : (
        <>
          <p className="text-sm text-muted">{t(business.isSample ? "sampleNote" : "note")}</p>
          <div className="mt-4 flex max-w-md items-center gap-6">
            <p aria-hidden className="text-5xl font-semibold tracking-tight tabular-nums">{business.rating !== null && formatDecimal(business.rating, locale)}</p>
            <ul className="grid flex-1 gap-1">
              {data.ratings.map((count, i) => (
                <li key={i} className="flex items-center gap-2 text-sm tabular-nums">
                  <span className="sr-only">{t("starsCount", { stars: 5 - i, count })}</span>
                  <span aria-hidden className="w-3 text-muted">{5 - i}</span>
                  <span aria-hidden className="h-1.5 flex-1 overflow-hidden rounded-full bg-surface"><span className="block h-full rounded-full bg-accent" style={{ width: `${(count / data.count) * 100}%` }} /></span>
                  <span aria-hidden className="w-8 text-right text-muted">{count}</span>
                </li>
              ))}
            </ul>
          </div>
          <ul className="mt-6 divide-y divide-line border-t border-line">
            {data.results.map((r) => (
              <li key={r.id} className="py-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><span className="font-semibold">{r.author}</span><Stars value={r.rating} /></div>
                <p className="mt-0.5 text-sm text-muted">{r.service_names[locale]}, {formatDate(r.created_at)}</p>
                {r.text && <p className="mt-2 max-w-[65ch] break-words whitespace-pre-line">{r.text}</p>}
                {r.reply && (
                  <div className="mt-3 max-w-[65ch] rounded-xl bg-surface px-4 py-3">
                    <p className="text-sm font-medium">{t("reply")}</p><p className="mt-0.5 break-words whitespace-pre-line">{r.reply}</p>
                  </div>
                )}
                {canReport && <ReportButton target={{ review: r.id }} author={r.author} signedIn={signedIn} />}
              </li>
            ))}
          </ul>
          <PageLinks page={data.page} pageCount={data.page_count} path={`/business/${business.slug}`} param="reviews" />
        </>
      )}
    </section>
  );
}
