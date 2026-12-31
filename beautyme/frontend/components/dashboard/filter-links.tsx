import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

/** A row of links that each show the page with another filter. */
export function FilterLinks({ label, items, className = "mb-6", wrap }: {
  label: string; items: { key: string; label: string; href: string; active: boolean }[]; className?: string;
  /** For a few links that must all be in sight on a phone. */
  wrap?: boolean;
}) {
  return (
    <nav aria-label={label} className={className}>
      <ul className={wrap ? "flex flex-wrap gap-2" : "scroll-strip relative -mx-4 flex gap-2 px-4 sm:mx-0 sm:px-0"}>
        {items.map((item) => (
          <li key={item.key} className="shrink-0">
            <Link href={item.href} aria-current={item.active ? "page" : undefined} className={cx("inline-flex min-h-10 items-center rounded-control border px-4 text-sm font-medium", item.active ? "border-ink bg-ink text-white" : "border-control bg-canvas hover:border-ink")}>
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
