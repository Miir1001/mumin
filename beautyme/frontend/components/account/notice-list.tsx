import { getTranslations } from "next-intl/server";
import type { Locale } from "next-intl";
import { PageLinks } from "@/components/dashboard/page-links";
import { MarkAllRead } from "@/components/account/mark-all-read";
import { Badge } from "@/components/ui/badge";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";
import { formatDate } from "@/lib/format";
import { ownerRequest } from "@/lib/server-session";
import type { Page } from "@/types/admin";
import type { Notice } from "@/types/customer";

/** Everything BeautyMe told this person, newest first. */
export async function NoticeList({ locale, path, page }: { locale: Locale; path: string; page?: string }) {
  const [t, data] = await Promise.all([
    getTranslations("notices"), ownerRequest<Page<Notice>>("notifications", locale, path, { language: locale, page, page_size: "20" }),
  ]);
  const notices = data?.results ?? [];
  if (notices.length === 0) return <div className="rounded-card border border-line bg-canvas"><StateMessage headingLevel="h2" kind="empty" title={t("emptyTitle")} body={t("emptyBody")} /></div>;
  return (
    <>
      {notices.some((n) => !n.is_read) && <MarkAllRead />}
      <ul className="divide-y divide-line overflow-hidden rounded-card border border-line bg-canvas">
        {notices.map((n) => (
          <li key={n.id}>
            <Link href={n.link} className={cx("block p-4 hover:bg-surface sm:px-6", !n.is_read && "bg-accent-soft")}>
              <span className="flex flex-wrap items-center gap-2 text-sm text-muted"><span className="tabular-nums">{formatDate(n.created_at, true)}</span>{!n.is_read && <Badge tone="warning">{t("unread")}</Badge>}</span>
              <span className="mt-0.5 block break-words">{n.text}</span>
            </Link>
          </li>
        ))}
      </ul>
      {data && <PageLinks page={data.page} pageCount={data.page_count} path={path} />}
    </>
  );
}
