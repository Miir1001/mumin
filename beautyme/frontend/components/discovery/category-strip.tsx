import { useTranslations } from "next-intl";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { categoryArt } from "@/lib/categories";
import { cx } from "@/lib/cx";
import { filterHref, type Filters } from "@/lib/filters";
import type { Category } from "@/types/business";

export function CategoryStrip({ categories, filters }: { categories: Category[]; filters: Filters }) {
  const t = useTranslations("categories");
  return (
    <nav aria-label={t("title")} className="my-9">
      <ul className="scroll-strip -mx-4 flex gap-3 px-4 py-1 sm:mx-0 sm:px-1">
        {categories.map((c) => {
          const active = c.slug === filters.category;
          return (
            <li key={c.slug} className="shrink-0 snap-start">
              <Link
                href={filterHref("/explore", { ...filters, page: undefined, category: active ? undefined : c.slug })}
                scroll={false}
                aria-current={active ? "true" : undefined}
                className={cx("flex items-center gap-3 rounded-2xl border p-1.5 pr-5 transition-colors", active ? "border-ink bg-ink text-white" : "border-line hover:border-ink")}
              >
                <span className="relative size-13 overflow-hidden rounded-xl"><Photo src={categoryArt(c.slug).photo} category={c.slug} sizes="104px" /></span>
                <span className="font-medium whitespace-nowrap">{c.name}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
