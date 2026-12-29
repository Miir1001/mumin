import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { Link } from "@/i18n/navigation";
import type { ChangeField, OwnerBusiness } from "@/types/owner";

/** What has been verified, and the two requests only the primary owner may send. */
export function AccessPanel({ business, pending }: { business: OwnerBusiness; pending: ChangeField[] }) {
  const t = useTranslations("editor");
  const owner = useTranslations("owner");
  const request = { path: `owner/businesses/${business.id}/change-requests`, wrap: "value", confirm: t("sendForReview") };
  const waiting = <Link href="/business/change-requests" className="font-medium underline underline-offset-4">{t("pending")}</Link>;
  return (
    <div className="grid divide-y divide-line">
      <Row title={t("phoneStatus")} body={t(business.is_phone_verified ? "phoneOn" : "phoneOff")} badge={<Badge tone={business.is_phone_verified ? "success" : "neutral"}>{owner(business.is_phone_verified ? "phoneVerified" : "phoneUnverified")}</Badge>} />
      <Row
        title={t("identityStatus")} body={t(business.is_identity_verified ? "identityOn" : "identityOff")}
        badge={<Badge tone={business.is_identity_verified ? "success" : "neutral"}>{owner(business.is_identity_verified ? "identityVerified" : "identityUnverified")}</Badge>}
      >
        {!business.is_identity_verified && (pending.includes("IDENTITY") ? waiting : (
          <FormDialog
            {...request} trigger={t("verify")} title={t("verify")} body={t("identityOff")} extra={{ field: "IDENTITY" }}
            fields={[{ name: "legal_name", label: t("legalName"), maxLength: 200 }, { name: "tax_id", label: t("taxId"), maxLength: 14 }]}
          />
        ))}
      </Row>
      <Row title={t("ownershipStatus")} body={t("ownershipBody")}>
        {pending.includes("OWNERSHIP") ? waiting : (
          <FormDialog {...request} trigger={t("transfer")} title={t("transfer")} body={t("ownershipBody")} extra={{ field: "OWNERSHIP" }} fields={[{ name: "phone", label: t("newOwnerPhone"), type: "tel" }]} />
        )}
      </Row>
    </div>
  );
}

function Row({ title, body, badge, children }: { title: string; body: string; badge?: ReactNode; children?: ReactNode }) {
  return (
    <section className="grid gap-3 py-5 first:pt-0 last:pb-0">
      <h2 className="flex flex-wrap items-center gap-2.5 font-semibold">{title}{badge}</h2>
      <p className="max-w-xl text-muted">{body}</p>
      {children && <div>{children}</div>}
    </section>
  );
}
