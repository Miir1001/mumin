import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { ReportButton } from "@/components/reviews/report-button";
import { Stars } from "@/components/reviews/stars";
import { StateMessage } from "@/components/ui/states";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { OwnerReview } from "@/types/customer";

type Props = PageProps<"/[locale]/business/reviews">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "reviews" });
  return { title: t("title") };
}

export default async function OwnerReviews({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/business/reviews";
  const { unanswered, page } = await firstValues(searchParams);
  const [t, visits, data] = await Promise.all([
    getTranslations("reviews"), getTranslations("visits"),
    ownerRequest<Page<OwnerReview>>("owner/reviews", locale, path, { unanswered: unanswered && "1", page, page_size: "20" }),
  ]);
  const reviews = data?.results ?? [];
  return (
    <>
      <PageTitle title={t("title")} note={t("ownerNote")} />
      <FilterLinks label={t("show")} items={[
        { key: "all", label: visits("all"), href: path, active: !unanswered },
        { key: "unanswered", label: t("unanswered"), href: `${path}?unanswered=1`, active: Boolean(unanswered) },
      ]} />
      {reviews.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("ownerEmpty")} body={t("ownerEmptyBody")} /></div>}
      <ul className="grid max-w-4xl gap-4">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-canvas p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><h2 className="font-semibold">{r.author}</h2><Stars value={r.rating} /></div>
            <p className="mt-0.5 text-sm break-words text-muted">{r.business_name}, {r.service_names[locale]}, {formatDate(r.created_at)}</p>
            {r.text && <p className="mt-2 break-words whitespace-pre-line">{r.text}</p>}
            {r.reply && <div className="mt-3 rounded-xl bg-surface px-4 py-3"><p className="text-sm font-medium">{t("reply")}</p><p className="mt-0.5 break-words whitespace-pre-line">{r.reply}</p></div>}
            <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2">
              <FormDialog
                trigger={t(r.reply ? "editAnswer" : "answer")} triggerLabel={`${t(r.reply ? "editAnswer" : "answer")}: ${r.author}`} title={t("answerTo", { name: r.author })} path={`owner/reviews/${r.id}`} confirm={t("publish")}
                fields={[{ name: "reply", label: t("reply"), hint: t("answerHint"), type: "textarea", value: r.reply, maxLength: 1000 }]}
              />
              <ReportButton target={{ review: r.id }} author={r.author} signedIn />
            </div>
          </li>
        ))}
      </ul>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ unanswered }} />}
    </>
  );
}
