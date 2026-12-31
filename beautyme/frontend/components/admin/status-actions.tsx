import { useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import type { Status } from "@/types/admin";

/** The same transitions as BusinessStatus in the API. */
const ACTIONS: Record<Status, ("publish" | "unpublish" | "suspend" | "restore" | "delete")[]> = {
  DRAFT: ["publish", "suspend", "delete"], PUBLISHED: ["unpublish", "suspend", "delete"],
  UNPUBLISHED: ["publish", "suspend", "delete"], SUSPENDED: ["restore", "delete"], DELETED: ["restore"],
};

export function StatusActions({ id, name, status, canPublish = true }: { id: number; name: string; status: Status; canPublish?: boolean }) {
  const t = useTranslations("admin");
  return ACTIONS[status].filter((action) => action !== "publish" || canPublish).map((action) => {
    const reason = action === "unpublish" || action === "suspend" ? "reasonForOwner" : action === "delete" ? "reasonPrivate" : null;
    return (
      <FormDialog
        key={action} trigger={t(`act.${action}`)} variant={action === "publish" ? "primary" : "secondary"}
        title={t("actTitle", { action: t(`act.${action}`), name })} body={t(`actBody.${action}`)}
        path={`admin/businesses/${id}/status`} extra={{ action }} confirm={t(`act.${action}`)}
        fields={reason ? [{ name: "note", label: t(reason), type: "textarea", maxLength: 300 }] : []}
        then={action === "delete" ? "/admin/businesses" : undefined}
      />
    );
  });
}
