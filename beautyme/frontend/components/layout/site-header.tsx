"use client";

import { Menu, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { CitySwitcher } from "@/components/layout/city-switcher";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Link, usePathname } from "@/i18n/navigation";
import { cx } from "@/lib/cx";
import type { User } from "@/types/customer";

const LINKS = [
  { id: "explore", href: "/explore" },
  { id: "categories", href: "/categories" },
  { id: "map", href: "/map" },
  { id: "business", href: "/#partners" },
] as const;

function NavLinks({ className, onNavigate }: { className: string; onNavigate?: () => void }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  return LINKS.map(({ id, href }) => (
    <li key={id}>
      <Link href={href} onClick={onNavigate} aria-current={pathname === href ? "page" : undefined} className={className}>{t(id)}</Link>
    </li>
  ));
}

type Visitor = Pick<User, "role" | "unread"> | null;

/** What the person can go to: customers their account, owners both, the Super Admin the panel. */
function VisitorLinks({ user, onNavigate, wide }: { user: Visitor; onNavigate?: () => void; wide?: boolean }) {
  const t = useTranslations("nav");
  const size = wide ? "w-full" : "";
  if (!user) {
    return (
      <>
        <Link href="/login" onClick={onNavigate} className={buttonClasses(wide ? "secondary" : "ghost", "md", size)}>{t("signIn")}</Link>
        <Link href="/business/register" onClick={onNavigate} className={buttonClasses("primary", "md", cx(size, wide && "!whitespace-normal"))}>{t("register")}</Link>
      </>
    );
  }
  if (user.role === "SUPER_ADMIN") return <Link href="/admin" onClick={onNavigate} className={buttonClasses("primary", "md", size)}>{t("dashboard")}</Link>;
  const isOwner = user.role === "BUSINESS_OWNER";
  return (
    <>
      <Link href="/favorites" onClick={onNavigate} className={buttonClasses(wide ? "secondary" : "ghost", "md", size)}>{t("favorites")}</Link>
      <Link href="/account" onClick={onNavigate} className={buttonClasses(wide ? "secondary" : isOwner ? "ghost" : "primary", "md", size)}>
        {t("account")}{user.unread > 0 && !isOwner && <Unread count={user.unread} />}
      </Link>
      {isOwner && <Link href="/business/dashboard" onClick={onNavigate} className={buttonClasses("primary", "md", cx(size, wide && "col-span-2"))}>{t("dashboard")}{user.unread > 0 && <Unread count={user.unread} />}</Link>}
    </>
  );
}

function Unread({ count }: { count: number }) {
  const t = useTranslations("nav");
  return (
    <span className="inline-grid h-5 min-w-5 place-items-center rounded-full bg-accent px-1 text-xs font-semibold text-ink tabular-nums">
      <span aria-hidden>{count > 99 ? "99+" : count}</span><span className="sr-only">{t("newMessages", { count })}</span>
    </span>
  );
}

export function SiteHeader({ user }: { user: Visitor }) {
  const t = useTranslations("nav");
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas">
      <div className="shell flex h-18 items-center gap-2 max-[389px]:gap-0 xl:gap-6">
        <Link href="/" aria-label={t("home")} className="inline-flex rounded-lg"><Logo /></Link>
        <nav aria-label={t("label")} className="hidden xl:block">
          <ul className="flex gap-1">
            <NavLinks className="inline-flex min-h-11 items-center rounded-control px-3 text-[0.9375rem] font-medium whitespace-nowrap hover:bg-surface aria-[current=page]:text-accent-deep" />
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1 max-[389px]:gap-0">
          <Link href="/search" aria-label={t("search")} title={t("search")} className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface aria-[current=page]:text-accent-deep" aria-current={pathname === "/search" ? "page" : undefined}>
            <Search aria-hidden className="size-5" />
          </Link>
          <CitySwitcher className="hidden sm:inline-flex" />
          <LanguageSwitcher />
          <div className="hidden items-center gap-2 xl:flex">
            <VisitorLinks user={user} />
          </div>
          <button type="button" onClick={() => setOpen(true)} aria-label={t("menu")} aria-haspopup="dialog" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface xl:hidden">
            <Menu aria-hidden className="size-6" />
          </button>
        </div>
      </div>
      {open && (
        <Dialog title="BeautyMe" onClose={close}>
          <nav aria-label={t("label")}>
            <ul className="divide-y divide-line">
              <NavLinks onNavigate={close} className="flex min-h-14 w-full items-center text-lg font-medium" />
            </ul>
          </nav>
          <CitySwitcher className="mt-4 flex border border-line sm:hidden" />
          <div className="mt-5 grid grid-cols-2 gap-3">
            <VisitorLinks user={user} onNavigate={close} wide />
          </div>
        </Dialog>
      )}
    </header>
  );
}
