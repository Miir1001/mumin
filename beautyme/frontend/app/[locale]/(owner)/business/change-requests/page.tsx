import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { ChangeCard } from "@/components/changes/change-card";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { StateMessage } from "@/components/ui/states";
import { getFilterOptions } from "@/lib/filter-options";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { ChangeRequest } from "@/types/owner";

type Props = PageProps<"/[locale]/business/change-requests">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "owner" });
  return { title: t("requests") };
}

export default async function OwnerChangeRequests({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/business/change-requests";
  const [t, { page }, { districts }] = await Promise.all([getTranslations(), firstValues(searchParams), getFilterOptions(locale)]);
  const data = await ownerRequest<Page<ChangeRequest>>("owner/change-requests", locale, path, { page });
  const requests = data?.results ?? [];
  return (
    <>
      <PageTitle title={t("owner.requests")} />
      {requests.length === 0 && <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("changes.emptyTitle")} body={t("changes.emptyBody")} /></div>}
      <div className="grid gap-4">
        {requests.map((change) => {
          const open = change.status === "PENDING" || change.status === "INFO_REQUESTED";
          const api = `owner/change-requests/${change.id}`;
          return (
            <ChangeCard key={change.id} change={change} districts={districts} title={change.business_name}>
              {open && (
                <>
                  {change.status === "INFO_REQUESTED" && (
                    <FormDialog trigger={t("changes.reply")} variant="primary" title={t("changes.reply")} body={change.review_note} method="PATCH" path={api} fields={[{ name: "owner_note", label: t("changes.replyLabel"), type: "textarea", maxLength: 1000 }]} confirm={t("changes.reply")} />
                  )}
                  <FormDialog trigger={t("changes.withdraw")} title={t("changes.withdrawTitle")} body={t("changes.withdrawBody")} method="DELETE" path={api} confirm={t("changes.withdraw")} />
                </>
              )}
            </ChangeCard>
          );
        })}
      </div>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} />}
    </>
  );
}
