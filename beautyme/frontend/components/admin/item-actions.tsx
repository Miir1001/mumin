import { useTranslations } from "next-intl";
import { FormDialog, type QuickField } from "@/components/dashboard/quick-form";

/** Edit and delete buttons for a category or a district. */
export function ItemActions({ name, path, fields }: { name: string; path: string; fields: QuickField[] }) {
  const t = useTranslations("admin");
  const panel = useTranslations("panel");
  return (
    <div className="flex gap-2">
      <FormDialog trigger={panel("edit")} triggerLabel={t("items.editTitle", { name })} title={t("items.editTitle", { name })} method="PATCH" path={path} fields={fields} confirm={panel("save")} />
      <FormDialog trigger={panel("delete")} triggerLabel={`${panel("delete")}: ${name}`} variant="ghost" title={t("items.deleteTitle", { name })} body={t("items.deleteBody")} method="DELETE" path={path} confirm={panel("delete")} />
    </div>
  );
}
