import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { LogoutButton } from "@/components/account/logout-button";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { DeleteDraft } from "@/components/onboarding/delete-draft";
import { buttonClasses } from "@/components/ui/button";
import { Photo } from "@/components/ui/photo";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { ownerRequest } from "@/lib/server-session";
import type { OwnerBusiness } from "@/types/owner";

type Props = PageProps<"/[locale]/business/dashboard">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "owner" });
  return { title: t("title"), robots: { index: false } };
}

/** The owner's listings. Editing after publication arrives with the full dashboard. */
export default async function OwnerBusinesses({ params }: Props) {
  const { locale } = await params;
  const [t, businesses] = await Promise.all([
    getTranslations("owner"),
    ownerRequest<OwnerBusiness[]>("owner/businesses", locale as Locale, "/business/dashboard").then((list) => list ?? []),
  ]);
  return (
    <div className="shell max-w-4xl py-10 lg:py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-4xl font-semibold tracking-[-0.03em]">{t("title")}</h1>
        <div className="flex flex-wrap gap-2">
          <LogoutButton />
          <Link href="/business/onboarding" className={buttonClasses("primary")}>{t("add")}</Link>
        </div>
      </div>
      {businesses.length === 0 && (
        <StateMessage headingLevel="h2" kind="empty" title={t("emptyTitle")} body={t("emptyBody")} action={<Link href="/business/onboarding" className={buttonClasses("primary")}>{t("add")}</Link>} />
      )}
      <ul className="grid gap-4">
        {businesses.map((b) => {
          const draft = b.publication_status === "DRAFT";
          return (
            <li key={b.id} className="grid gap-4 rounded-card border border-line p-4 sm:grid-cols-[7rem_minmax(0,1fr)_auto] sm:items-center sm:p-5">
              <span className="relative block aspect-[16/9] overflow-hidden rounded-xl sm:aspect-square">
                <Photo src={b.media.find((m) => m.kind === "COVER")?.url ?? ""} category={b.category} sizes="(min-width: 640px) 14rem, 90vw" />
              </span>
              <div className="min-w-0">
                <h2 className="text-lg font-semibold break-words">{b.name}</h2>
                <p className="mt-1.5"><StatusBadge status={b.publication_status} label={t(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`)} /></p>
                <p className="mt-2 text-sm text-muted">
                  {draft ? t("stepsLeft", { count: new Set(b.missing.map((m) => m.step)).size }) : t(b.is_withheld ? "checkingBody" : b.publication_status === "PUBLISHED" ? "publishedBody" : "hiddenBody")}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                {draft && <><Link href={`/business/onboarding/${b.id}`} className={buttonClasses("primary")}>{t("continue")}</Link><DeleteDraft id={b.id} name={b.name} /></>}
                {b.publication_status === "PUBLISHED" && <Link href={`/business/${b.slug}`} className={buttonClasses("secondary")}>{t("view")}</Link>}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
