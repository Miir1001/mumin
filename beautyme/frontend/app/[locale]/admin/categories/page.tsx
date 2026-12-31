import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { ItemActions } from "@/components/admin/item-actions";
import { FormDialog, type QuickField } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { ownerRequest } from "@/lib/server-session";
import type { AdminCategory } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/categories">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.categories") };
}

export default async function AdminCategories({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, list] = await Promise.all([
    getTranslations("admin"), ownerRequest<AdminCategory[]>("admin/categories", locale, "/admin/categories").then((data) => data ?? []),
  ]);
  const name = (c: AdminCategory) => c[`name_${locale}`];
  const top = list.filter((c) => c.parent === null);
  const childrenOf = (c: AdminCategory) => list.filter((child) => child.parent === c.id);
  const fields = (c?: AdminCategory): QuickField[] => [
    { name: "name_uz", label: t("items.name_uz"), value: c?.name_uz, maxLength: 80 },
    { name: "name_ru", label: t("items.name_ru"), value: c?.name_ru, maxLength: 80 },
    { name: "name_en", label: t("items.name_en"), value: c?.name_en, maxLength: 80 },
    {
      name: "parent", label: t("items.parent"), type: "select", value: c?.parent,
      options: [{ value: "", label: t("items.topLevel") }, ...top.filter((p) => p.id !== c?.id).map((p) => ({ value: String(p.id), label: name(p) }))],
    },
    { name: "keywords", label: t("items.keywords"), value: c?.keywords },
    { name: "position", label: t("items.position"), type: "number", value: c?.position ?? list.length },
    { name: "is_active", label: t("items.is_active"), type: "checkbox", value: c?.is_active ?? true },
  ];
  const row = (c: AdminCategory) => (
    <div className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 font-medium">{name(c)}{!c.is_active && <Badge>{t("items.inactive")}</Badge>}</p>
        <p className="text-sm text-muted">{t("items.count", { count: c.business_count })}</p>
      </div>
      <ItemActions name={name(c)} path={`admin/categories/${c.id}`} fields={fields(c)} />
    </div>
  );
  return (
    <>
      <PageTitle title={t("nav.categories")} note={t("items.delay")} actions={<FormDialog trigger={t("items.addCategory")} variant="primary" size="md" title={t("items.addCategory")} path="admin/categories" fields={fields()} confirm={t("items.add")} />} />
      <ul className="max-w-3xl divide-y divide-line rounded-card border border-line bg-canvas px-4 sm:px-6">
        {top.map((c) => {
          const children = childrenOf(c);
          return (
            <li key={c.id}>
              {row(c)}
              {children.length > 0 && <ul className="mb-3 ml-2 divide-y divide-line border-l-2 border-line pl-4 sm:ml-4">{children.map((child) => <li key={child.id}>{row(child)}</li>)}</ul>}
            </li>
          );
        })}
      </ul>
    </>
  );
}
