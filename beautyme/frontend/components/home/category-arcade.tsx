import { useTranslations } from "next-intl";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { categoryArt } from "@/lib/categories";
import type { Category } from "@/types/business";

/** Heights by distance from the middle, like a madrasa facade. Desktop only. */
const HEIGHTS = ["lg:h-76", "lg:h-66", "lg:h-60", "lg:h-56", "lg:h-52"];
const MAX_ARCHES = 9;

export function CategoryArcade({ categories }: { categories: Category[] }) {
  const t = useTranslations("categories");
  const shown = categories.slice(0, MAX_ARCHES);
  if (shown.length === 0) return <div className="h-14" />;
  const middle = Math.floor(shown.length / 2);
  return (
    <div className="pt-8 pb-10 lg:pt-6">
      <h2 className="shell mb-4 text-lg font-semibold lg:sr-only">{t("title")}</h2>
      <ul className="shell scroll-strip flex items-end gap-3 lg:gap-4">
        {shown.map((category, i) => (
          <li key={category.slug} className="w-28 shrink-0 snap-start lg:w-auto lg:flex-1">
            <Link href={`/explore?category=${category.slug}`} className="group block rounded-lg">
              <span className={`arch relative block h-44 ${HEIGHTS[Math.abs(i - middle)]}`}>
                <Photo
                  src={categoryArt(category.slug).photo}
                  category={category.slug}
                  sizes="(min-width: 1024px) 18rem, 12rem"
                  eager
                  className="transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="mt-3 block min-h-10 text-center text-sm leading-tight font-medium underline-offset-4 group-hover:underline">{category.name}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
