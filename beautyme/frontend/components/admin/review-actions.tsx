import { useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import type { ReviewStatus } from "@/types/customer";

/** What the Super Admin can do with a review now. */
export function ReviewActions({ review: { id, status } }: { review: { id: number; status: ReviewStatus } }) {
  const t = useTranslations("admin.reviews");
  const path = `admin/reviews/${id}`;
  return (
    <>
      {(status === "PENDING" || status === "HIDDEN") && <FormDialog path={path} trigger={t("publish")} variant="primary" title={t("publish")} body={t("publishBody")} extra={{ action: "publish" }} confirm={t("publish")} />}
      {(status === "PENDING" || status === "PUBLISHED") && <FormDialog path={path} trigger={t("hide")} title={t("hide")} body={t("hideBody")} extra={{ action: "hide" }} fields={[{ name: "note", label: t("reasonForAuthor"), type: "textarea", maxLength: 300 }]} confirm={t("hide")} />}
    </>
  );
}
