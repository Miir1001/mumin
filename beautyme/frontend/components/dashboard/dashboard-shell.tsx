"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Link, usePathname } from "@/i18n/navigation";
import { cx } from "@/lib/cx";

export type DashboardNavItem = { href: string; label: string; icon: LucideIcon; count?: number };

/** Frame for the owner dashboard and the Super Admin panel. The first item is their home. */
export function DashboardShell({ brand, navLabel, items, tools, children }: {
  brand: ReactNode; navLabel: string; items: DashboardNavItem[]; tools?: ReactNode; children: ReactNode;
}) {
  const pathname = usePathname();
  const active = (href: string) => pathname === href || (href !== items[0].href && pathname.startsWith(`${href}/`));
  const strip = useRef<HTMLUListElement>(null);
  // On a phone the menu scrolls sideways and the open page may be off screen.
  useEffect(() => {
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [pathname]);
  return (
    <div className="min-h-dvh bg-surface lg:grid lg:grid-cols-[15.5rem_minmax(0,1fr)]">
      <aside className="sticky top-0 z-20 flex flex-col border-line bg-canvas max-lg:border-b lg:h-dvh lg:overflow-y-auto lg:border-r">
        <div className="flex items-center justify-between gap-1 px-4 pt-3 lg:px-5 lg:py-6">{brand}<div className="lg:hidden">{tools}</div></div>
        <nav aria-label={navLabel}>
          <ul ref={strip} className="scroll-strip relative flex gap-1 px-3 py-2 lg:grid">
            {items.map(({ href, label, icon: Icon, count }) => (
              <li key={href} className="shrink-0">
                <Link
                  href={href}
                  aria-current={active(href) ? "page" : undefined}
                  className={cx(
                    "flex min-h-11 items-center gap-3 rounded-control px-3 text-[0.9375rem] font-medium whitespace-nowrap",
                    active(href) ? "bg-accent-soft text-accent-deep" : "text-muted hover:bg-surface hover:text-ink",
                  )}
                >
                  <Icon aria-hidden className="size-4.5" />{label}
                  {count ? <span className="grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-ink tabular-nums lg:ml-auto">{count}</span> : null}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="mt-auto hidden px-3 py-5 lg:block">{tools}</div>
      </aside>
      <main id="main" className="min-w-0 px-4 py-8 sm:px-8 lg:px-10">{children}</main>
    </div>
  );
}

export function PageTitle({ title, note, actions }: { title: string; note?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-3xl font-semibold tracking-[-0.02em] break-words">{title}</h1>
        {note && <div className="mt-2 max-w-2xl text-muted">{note}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
