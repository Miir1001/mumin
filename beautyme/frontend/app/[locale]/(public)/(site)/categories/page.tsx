import type { Metadata } from "next";
import type { Locale } from "next-intl";
import { getTranslations } from "next-intl/server";
import { RetryButton } from "@/components/discovery/retry-button";
import { Photo } from "@/components/ui/photo";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { getFilterOptions } from "@/lib/filter-options";
import { categoryArt } from "@/lib/categories";
import { pageLinks } from "@/lib/page-metadata";

type Props = PageProps<"/[locale]/categories">;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "categories" });
  return { title: t("pageTitle"), description: t("pageBody"), alternates: pageLinks(locale, "/categories") };
}

export default async function CategoriesPage({ params }: Props) {
  const locale = (await params).locale as Locale;
  const [t, { categories }] = await Promise.all([getTranslations(), getFilterOptions(locale)]);
  return (
    <div className="shell py-10 lg:py-14">
      <h1 className="text-4xl font-semibold tracking-[-0.03em] sm:text-5xl">{t("categories.pageTitle")}</h1>
      <p className="mt-3 mb-10 max-w-xl text-lg text-muted">{t("categories.pageBody")}</p>
      {categories.length === 0 && <StateMessage kind="error" title={t("results.errorTitle")} body={t("results.errorBody")} action={<RetryButton />} />}
      <ul className="grid grid-cols-2 gap-x-5 gap-y-9 md:grid-cols-3 lg:gap-x-7">
        {categories.map((c, i) => (
          <li key={c.slug}>
            <Link href={`/explore?category=${c.slug}`} className="group block rounded-card">
              <span className="relative block aspect-[4/3] overflow-hidden rounded-card">
                <Photo src={categoryArt(c.slug).photo} category={c.slug} eager={i < 6} sizes="(min-width: 768px) 28rem, 46vw" className="transition-transform duration-500 group-hover:scale-[1.03]" />
              </span>
              <span className="mt-3 block text-lg leading-snug font-semibold underline-offset-4 group-hover:underline">{c.name}</span>
              <span className="text-sm text-muted">{t("results.count", { count: c.businessCount })}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
