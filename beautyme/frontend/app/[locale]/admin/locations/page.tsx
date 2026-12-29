import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { PageTitle } from "@/components/dashboard/dashboard-shell";
import { ItemActions } from "@/components/admin/item-actions";
import { FormDialog, type QuickField } from "@/components/dashboard/quick-form";
import { ownerRequest } from "@/lib/server-session";
import type { AdminCity, AdminDistrict } from "@/types/admin";

type Props = PageProps<"/[locale]/admin/locations">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale as Locale, namespace: "admin" });
  return { title: t("nav.locations") };
}

export default async function AdminLocations({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, cities] = await Promise.all([
    getTranslations("admin"), ownerRequest<AdminCity[]>("admin/cities", locale, "/admin/locations").then((data) => data ?? []),
  ]);
  const names = (item?: AdminCity | AdminDistrict): QuickField[] => (["name_uz", "name_ru", "name_en"] as const).map((name) => ({ name, label: t(`items.${name}`), value: item?.[name], maxLength: 80 }));
  const fields = (d?: AdminDistrict): QuickField[] => [
    ...names(d),
    { name: "lat", label: t("items.lat"), type: "number", value: d?.lat }, { name: "lng", label: t("items.lng"), type: "number", value: d?.lng },
  ];
  return (
    <>
      <PageTitle title={t("nav.locations")} note={t("items.delay")} />
      {cities.map((city) => (
        <section key={city.id} className="max-w-3xl">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-xl font-semibold">{city[`name_${locale}`]}</h2>
            <div className="flex flex-wrap gap-2">
              <FormDialog trigger={t("items.editCity")} title={t("items.editCity")} method="PATCH" path={`admin/cities/${city.id}`} fields={names(city)} confirm={t("save")} />
              <FormDialog trigger={t("items.addDistrict")} variant="primary" title={t("items.addDistrict")} path={`admin/cities/${city.id}/districts`} fields={fields()} confirm={t("items.add")} />
            </div>
          </div>
          <ul className="divide-y divide-line rounded-card border border-line bg-canvas px-4 sm:px-6">
            {city.districts.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div><p className="font-medium">{d[`name_${locale}`]}</p><p className="text-sm text-muted">{t("items.count", { count: d.business_count })}</p></div>
                <ItemActions name={d[`name_${locale}`]} path={`admin/districts/${d.id}`} fields={fields(d)} />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  );
}
