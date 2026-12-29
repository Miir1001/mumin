import { useTranslations } from "next-intl";
import { Photo } from "@/components/ui/photo";
import { Link } from "@/i18n/navigation";
import { CATEGORIES } from "@/lib/categories";

/** Heights rise to the centre like a madrasa facade. Desktop only. */
const HEIGHTS = ["lg:h-52", "lg:h-56", "lg:h-60", "lg:h-66", "lg:h-76", "lg:h-66", "lg:h-60", "lg:h-56", "lg:h-52"];

export function CategoryArcade() {
  const t = useTranslations("categories");
  return (
    <div id="categories" className="pt-8 pb-10 lg:pt-6">
      <h2 className="shell mb-4 text-lg font-semibold lg:sr-only">{t("title")}</h2>
      <ul className="shell scroll-strip flex items-end gap-3 lg:gap-4">
        {CATEGORIES.map((category, i) => (
          <li key={category.id} className="w-28 shrink-0 snap-start lg:w-auto lg:flex-1">
            <Link href={`/?category=${category.id}#results`} className="group block rounded-lg">
              <span className={`arch relative block h-44 ${HEIGHTS[i]}`}>
                <Photo
                  name={category.photo}
                  category={category.id}
                  sizes="(min-width: 1024px) 18rem, 12rem"
                  eager
                  className="transition-transform duration-500 group-hover:scale-105"
                />
              </span>
              <span className="mt-3 block min-h-10 text-center text-sm leading-tight font-medium underline-offset-4 group-hover:underline">
                {t(category.id)}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
