import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { FilterForm } from "@/components/admin/filter-form";
import { StatusActions } from "@/components/admin/status-actions";
import { DataTable } from "@/components/dashboard/data-table";
import { PageLinks } from "@/components/dashboard/page-links";
import { StatusBadge } from "@/components/dashboard/status-badge";
import { Badge } from "@/components/ui/badge";
import { buttonClasses } from "@/components/ui/button";
import { SelectField, TextField } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getPlans } from "@/lib/api";
import { DistrictOptions } from "@/components/discovery/district-options";
import { getFilterOptions, selectableCategories } from "@/lib/filter-options";
import { formatDate } from "@/lib/format";
import { firstValues, ownerRequest } from "@/lib/server-session";
import type { PlanCode } from "@/types/billing";
import type { BusinessRow, Page } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/businesses">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.businesses") };
}

const STATUSES = ["DRAFT", "PUBLISHED", "UNPUBLISHED", "SUSPENDED"] as const;
const BADGES = ["phone", "identity", "ownership"] as const;

export default async function AdminBusinesses({ params, searchParams }: Props) {
  const locale = (await params).locale as Locale;
  const path = "/admin/businesses";
  const { q, category, district, status, verified, withheld, plan, page } = await firstValues(searchParams);
  const query = { q, category, district, status, verified, withheld, plan };
  const [t, owner, data, options, plans] = await Promise.all([
    getTranslations("admin"), getTranslations("owner"),
    ownerRequest<Page<BusinessRow>>("admin/businesses", locale, path, { ...query, page, page_size: "20" }),
    getFilterOptions(locale), getPlans(),
  ]);
  const planName = (code: PlanCode) => plans?.find((p) => p.code === code)?.names[locale] ?? code;
  const all = <option value="">{t("all")}</option>;
  const label = (b: BusinessRow) => (b.publication_status === "DELETED" ? t("businesses.DELETED") : owner(b.is_withheld ? "status.CHECKING" : `status.${b.publication_status}`));
  return (
    <>
      <PageTitle title={t("nav.businesses")} actions={<Link href="/admin/businesses/create" className={buttonClasses("primary")}>{t("businesses.create")}</Link>} />
      <FilterForm submit={t("filter")}>
        <TextField type="search" name="q" label={t("search")} placeholder={t("businesses.searchHint")} defaultValue={q} maxLength={100} />
        <SelectField name="category" label={t("businesses.category")} defaultValue={category}>{all}{selectableCategories(options.categories).map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}</SelectField>
        <SelectField name="district" label={t("businesses.district")} defaultValue={district}>{all}<DistrictOptions districts={options.districts} /></SelectField>
        <SelectField name="status" label={t("businesses.status")} defaultValue={status}>
          {all}{STATUSES.map((s) => <option key={s} value={s}>{owner(`status.${s}`)}</option>)}<option value="DELETED">{t("businesses.DELETED")}</option>
        </SelectField>
        <SelectField name="verified" label={t("businesses.verification")} defaultValue={verified}>{all}{[...BADGES, "none" as const].map((v) => <option key={v} value={v}>{t(`businesses.verified.${v}`)}</option>)}</SelectField>
        <SelectField name="plan" label={t("businesses.plan")} defaultValue={plan}>{all}{(["FREE", "PRO", "PLUS"] as const).map((p) => <option key={p} value={p}>{planName(p)}</option>)}</SelectField>
        <label className="flex min-h-11 items-center gap-2.5 text-sm font-medium xl:order-last xl:col-span-full xl:min-h-0">
          <input type="checkbox" name="withheld" value="true" defaultChecked={withheld === "true"} className="size-5 accent-ink" />{t("businesses.withheldOnly")}
        </label>
      </FilterForm>
      <DataTable
        caption={t("nav.businesses")}
        rows={data?.results ?? []}
        rowKey={(b) => String(b.id)}
        empty={<StateMessage headingLevel="h2" kind="empty" title={t("none")} body={t("noneBody")} />}
        columns={[
          {
            key: "name", header: t("businesses.name"), cell: (b) => (
              <span className="flex max-w-72 items-center gap-2">
                {b.publication_status === "DELETED"
                  ? <span className="truncate font-medium">{b.name}</span>
                  : <Link href={`${path}/${b.id}`} className="truncate font-medium underline-offset-4 hover:underline">{b.name}</Link>}
                {b.is_sample && <Badge>{t("sample")}</Badge>}
              </span>
            ),
          },
          { key: "status", header: t("businesses.status"), cell: (b) => <StatusBadge status={b.publication_status} label={label(b)} /> },
          { key: "plan", header: t("businesses.plan"), cell: (b) => <Badge tone={b.plan === "FREE" ? "neutral" : "accent"}>{planName(b.plan)}</Badge> },
          {
            key: "actions", header: t("audit.action"), cell: (b) => (b.publication_status === "DELETED"
              ? <StatusActions id={b.id} name={b.name} status="DELETED" />
              : <Link href={`${path}/${b.id}/edit`} aria-label={`${t("businesses.edit")}: ${b.name}`} className={buttonClasses("secondary", "sm")}>{owner("edit")}</Link>),
          },
          { key: "category", header: t("businesses.category"), cell: (b) => b.category_names[locale] },
          { key: "district", header: t("businesses.district"), cell: (b) => b.district_names?.[locale] ?? "–" },
          { key: "owner", header: t("businesses.owner"), cell: (b) => b.owner_name ?? <span className="text-muted">{t("businesses.noOwner")}</span> },
          {
            key: "verified", header: t("businesses.verification"),
            cell: (b) => BADGES.filter((v) => b[`is_${v}_verified`]).map((v) => t(`businesses.verified.${v}`)).join(", ") || "–",
          },
          { key: "created", header: t("businesses.created"), cell: (b) => formatDate(b.created_at) },
        ]}
      />
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} query={query} />}
    </>
  );
}
