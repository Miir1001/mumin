import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { FilterForm } from "@/components/admin/filter-form";
import { ReviewActions } from "@/components/admin/review-actions";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { PageLinks } from "@/components/dashboard/page-links";
import { Stars } from "@/components/reviews/stars";
import { Badge, type BadgeTone } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { AdminReview, ReviewStatus } from "@/types/customer";

type Props = PageProps<"/[locale]/admin/reviews">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.reviews") };
}

const tones: Record<ReviewStatus, BadgeTone> = { PENDING: "warning", PUBLISHED: "success", HIDDEN: "error", REMOVED: "neutral" };
const STATUSES = ["PENDING", "PUBLISHED", "HIDDEN", "REMOVED"] as const;

export default async function AdminReviews({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/reviews";
  const { q, status, rating, page } = await firstValues(searchParams);
  const [t, texts, visits, data] = await Promise.all([
    getTranslations("admin"), getTranslations("reviews"), getTranslations("visits"),
    ownerRequest<Page<AdminReview>>("admin/reviews", locale, path, { q, status, rating, page, page_size: "20" }),
  ]);
  const reviews = data?.results ?? [];
  return (
    <>
      <PageTitle title={t("nav.reviews")} note={t("reviews.note")} />
      <FilterForm submit={t("filter")} fields={3}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("reviews.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={visits("statusFilter")} defaultValue={status}>
          <option value="">{t("all")}</option>{STATUSES.map((s) => <option key={s} value={s}>{texts(`status.${s}`)}</option>)}
        </SelectField>
        <SelectField name="rating" label={t("reviews.rating")} defaultValue={rating}>
          <option value="">{t("all")}</option>{[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{texts("stars", { stars: n })}</option>)}
        </SelectField>
      </FilterForm>
      {reviews.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("none")} body={t("noneBody")} /></div>}
      <ul className="grid max-w-4xl gap-4">
        {reviews.map((r) => (
          <li key={r.id} className="rounded-card border border-line bg-canvas p-4 sm:p-6">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              <h2 className="font-semibold break-words"><Link href={`/admin/businesses/${r.business_id}`} className="underline underline-offset-4">{r.business_name}</Link></h2>
              <Stars value={r.rating} /><Badge tone={tones[r.status]}>{texts(`status.${r.status}`)}</Badge>
            </div>
            <p className="mt-0.5 text-sm break-words text-muted">{r.customer_name}, {formatPhone(r.customer_phone)}, {formatDate(r.created_at, true)}</p>
            {r.text && <p className="mt-2 break-words whitespace-pre-line">{r.text}</p>}
            {r.reply && <div className="mt-3 rounded-xl bg-surface px-4 py-3"><p className="text-sm font-medium">{texts("reply")}</p><p className="mt-0.5 break-words whitespace-pre-line">{r.reply}</p></div>}
            {r.review_note && <p className="mt-2 text-sm break-words text-muted">{visits("reason", { note: r.review_note })}</p>}
            <div className="mt-4 flex flex-wrap gap-2 empty:hidden"><ReviewActions review={r} /></div>
          </li>
        ))}
      </ul>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status, rating }} />}
    </>
  );
}
