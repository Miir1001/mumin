import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { FilterForm } from "@/components/admin/filter-form";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { FormDialog } from "@/components/dashboard/quick-form";
import { Badge } from "@/components/ui/badge";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { formatDate, formatPhone } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { OwnerAccount, Page } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/owners">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.owners") };
}

export default async function AdminOwners({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/owners";
  const { q, status, page, role } = await firstValues(searchParams);
  const customers = role === "customer";
  const tab = customers ? "customer" : undefined;
  const [t, data] = await Promise.all([
    getTranslations("admin"), ownerRequest<Page<OwnerAccount>>("admin/owners", locale, path, { q, status, page, role: tab, page_size: "20" }),
  ]);
  return (
    <>
      <PageTitle title={t("nav.owners")} note={customers ? undefined : t("owners.assignHint")} />
      <FilterLinks label={t("owners.kind")} items={[
        { key: "owners", label: t("owners.ownersTab"), href: path, active: !customers },
        { key: "customers", label: t("owners.customersTab"), href: `${path}?role=customer`, active: customers },
      ]} />
      <FilterForm submit={t("filter")} fields={2}>
        {customers && <input type="hidden" name="role" value="customer" />}
        <TextField type="search" name="q" label={t("search")} placeholder={t("owners.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="status" label={t("owners.account")} defaultValue={status}>
          <option value="">{t("all")}</option><option value="active">{t("owners.active")}</option><option value="suspended">{t("owners.suspended")}</option>
        </SelectField>
      </FilterForm>
      <DataTable
        caption={t("nav.owners")}
        rows={data?.results ?? []}
        rowKey={(o) => String(o.id)}
        empty={<StateMessage headingLevel="h2" kind="empty" title={t("none")} body={t("noneBody")} />}
        columns={[
          { key: "name", header: t("owners.name"), cell: (o) => <span className="block max-w-56 truncate font-medium">{o.full_name}</span> },
          { key: "phone", header: t("owners.phone"), cell: (o) => <>{formatPhone(o.phone_number)}<span className="block text-sm text-muted">{t(o.phone_verified_at ? "owners.verified" : "owners.unverified")}</span></> },
          ...(customers ? [] : [{
            key: "businesses", header: t("owners.businesses"), cell: (o: OwnerAccount) => (o.businesses.length === 0 ? "–" : (
              <ul className="max-w-72 whitespace-normal">
                {o.businesses.map((b) => <li key={b.id}><Link href={`/admin/businesses/${b.id}`} className="underline underline-offset-4">{b.name}</Link>{b.role === "MANAGER" && ` (${t("businesses.MANAGER")})`}</li>)}
              </ul>
            )),
          }]),
          { key: "account", header: t("owners.account"), cell: (o) => <Badge tone={o.is_active ? "success" : "error"}>{t(o.is_active ? "owners.active" : "owners.suspended")}</Badge> },
          { key: "registered", header: t("owners.registered"), cell: (o) => formatDate(o.created_at) },
          {
            key: "actions", header: t("audit.action"), cell: (o) => {
              const action = o.is_active ? "suspend" : "restore";
              return (
                <FormDialog
                  trigger={t(`act.${action}`)} triggerLabel={t("actTitle", { action: t(`act.${action}`), name: o.full_name })} title={t("actTitle", { action: t(`act.${action}`), name: o.full_name })}
                  body={t(`owners.${action}Body`)} path={`admin/owners/${o.id}/status`} extra={{ action }} confirm={t(`act.${action}`)}
                  fields={o.is_active ? [{ name: "note", label: t("reasonPrivate"), type: "textarea", maxLength: 300 }] : []}
                />
              );
            },
          },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={{ q, status, role: tab }} />}
    </>
  );
}
