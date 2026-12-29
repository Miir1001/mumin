import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

export type DashboardNavItem = { href: string; label: string; icon: LucideIcon };

/** Frame for the owner dashboard and the Super Admin panel. */
export function DashboardShell({ brand, navLabel, items, current, title, actions, children }: {
  brand: ReactNode; navLabel: string; items: DashboardNavItem[]; current?: string;
  title: string; actions?: ReactNode; children: ReactNode;
}) {
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 z-20 border-line bg-canvas max-lg:border-b lg:h-dvh lg:overflow-y-auto lg:border-r">
        <div className="px-5 pt-4 lg:py-6">{brand}</div>
        <nav aria-label={navLabel}>
          <ul className="scroll-strip flex gap-1 px-3 py-2 lg:grid">
            {items.map(({ href, label, icon: Icon }) => (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={href === current ? "page" : undefined}
                  className={cx(
                    "flex min-h-11 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-medium whitespace-nowrap",
                    href === current ? "bg-accent-soft text-accent-deep" : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  <Icon aria-hidden className="size-4.5" />{label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </aside>
      <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10">
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold tracking-[-0.02em]">{title}</h1>
          {actions}
        </div>
        {children}
      </main>
    </div>
  );
}
