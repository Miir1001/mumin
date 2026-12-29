import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DeleteDraft } from "@/components/onboarding/delete-draft";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { getFilterOptions, selectableCategories } from "@/lib/filter-options";
import { ownerRequest } from "@/lib/server-session";
import type { OwnerBusiness } from "@/types/owner";

type Props = PageProps<"/[locale]/business/businesses">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "owner" });
  return { title: t("title") };
}

export default async function OwnerBusinesses({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, stats, businesses, options, plans] = await Promise.all([
    getTranslations("owner"), getTranslations("stats"),
    ownerRequest<OwnerBusiness[]>("owner/businesses", locale, "/business/businesses").then((list) => list ?? []),
    getFilterOptions(locale), getPlans(),
  ]);
  const categories = selectableCategories(options.categories);
  const add = <Link href="/business/onboarding" className={buttonClasses("primary")}>{t("add")}</Link>;
  return (
    <>
      <PageTitle title={t("title")} actions={businesses.length > 0 && add} />
      {businesses.length === 0 && (
        <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={add} /></div>
      )}
      <ul className="grid gap-4">
        {businesses.map((b) => {
          const draft = b.publication_status === "DRAFT";
          const editable = !draft && !b.is_withheld && b.publication_status !== "SUSPENDED";
          return (
            <li key={b.id} className="grid gap-4 rounded-card border border-line bg-canvas p-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center sm:p-5">
              <span className="relative block aspect-[16/9] overflow-hidden rounded-xl sm:aspect-square">
                <Photo src={b.media.find((m) => m.kind === "COVER")?.url ?? ""} category={b.category} sizes="(min-width: 640px) 14rem, 90vw" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words">{b.name}</h2>
                <p className="text-sm text-muted">{categories.find((c) => c.slug === b.category)?.name}</p>
                <p className="mt-2 flex flex-wrap gap-1.5">
                  <StatusBadge status={b.publication_status} label={t(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`)} />
                  {!draft && <Badge tone={b.is_phone_verified ? "success" : "neutral"}>{t(b.is_phone_verified ? "phoneVerified" : "phoneUnverified")}</Badge>}
                  {!draft && <Badge tone={b.is_identity_verified ? "success" : "neutral"}>{t(b.is_identity_verified ? "identityVerified" : "identityUnverified")}</Badge>}
                  {!draft && b.plan !== "FREE" && <Badge tone="accent">{t("plan", { plan: plans?.find((p) => p.code === b.plan)?.names[locale] ?? b.plan })}</Badge>}
                </p>
                <p className="mt-2 text-sm break-words text-muted">
                  {draft ? t("stepsLeft", { count: new Set(b.missing.map((m) => m.step)).size }) : t(b.is_withheld ? "checkingBody" : b.publication_status === "PUBLISHED" ? "publishedBody" : "hiddenBody")}
                  {b.status_note && <> {t("reason", { note: b.status_note })}</>}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {draft && <><Link href={`/business/onboarding/${b.id}`} className={buttonClasses("primary")}>{t("continue")}</Link><DeleteDraft id={b.id} name={b.name} /></>}
                {editable && <Link href={`/business/businesses/${b.id}/edit`} aria-label={`${t("edit")}: ${b.name}`} className={buttonClasses("primary")}>{t("edit")}</Link>}
                {!draft && <Link href={`/business/analytics?business=${b.id}`} aria-label={`${stats("title")}: ${b.name}`} className={buttonClasses("secondary")}>{stats("title")}</Link>}
                {b.publication_status === "PUBLISHED" && <Link href={`/business/${b.slug}`} className={buttonClasses("secondary")}>{t("view")}</Link>}
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
