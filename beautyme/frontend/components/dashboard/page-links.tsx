import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/button";
import { Link } from "@/i18n/navigation";

/** Previous and next as links, so a page of a list can be shared. */
export function PageLinks({ page, pageCount, path, query = {}, param = "page" }: {
  page: number; pageCount: number; path: string; query?: Record<string, string | undefined>; param?: string;
}) {
  const t = useTranslations();
  if (pageCount <= 1) return null;
  const to = (number: number) => ({ pathname: path, query: { ...query, [param]: number }, ...(param !== "page" && { hash: param }) });
  const style = buttonClasses("secondary", "sm");
  return (
    <nav aria-label={t("results.pages")} className="flex items-center justify-between gap-4 pt-4">
      {page > 1 ? <Link href={to(page - 1)} className={style}><ChevronLeft aria-hidden className="size-4" />{t("results.previous")}</Link> : <span />}
      <p className="text-sm text-muted tabular-nums">{t("admin.page", { page, total: pageCount })}</p>
      {page < pageCount ? <Link href={to(page + 1)} className={style}>{t("results.next")}<ChevronRight aria-hidden className="size-4" /></Link> : <span />}
    </nav>
  );
}
