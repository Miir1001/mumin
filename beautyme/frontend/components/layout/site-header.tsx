"use client";

import { Menu } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { buttonClasses } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Link, usePathname } from "@/i18n/navigation";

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

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  const t = useTranslations("nav");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas">
      <div className="shell flex h-18 items-center gap-2 lg:gap-6">
        <Link href="/" aria-label={t("home")} className="inline-flex rounded-lg"><Logo /></Link>
        <nav aria-label={t("label")} className="hidden lg:block">
          <ul className="flex gap-1">
            <NavLinks className="inline-flex min-h-11 items-center rounded-control px-3.5 text-[0.9375rem] font-medium hover:bg-surface aria-[current=page]:text-accent-deep" />
          </ul>
        </nav>
        <div className="ml-auto flex items-center gap-1">
          <LanguageSwitcher />
          <div className="hidden items-center gap-2 lg:flex">
            {signedIn ? <Link href="/business/dashboard" className={buttonClasses("primary")}>{t("dashboard")}</Link> : (
              <>
                <Link href="/login" className={buttonClasses("ghost")}>{t("signIn")}</Link>
                <Link href="/business/register" className={buttonClasses("primary")}>{t("register")}</Link>
              </>
            )}
          </div>
          <button type="button" onClick={() => setOpen(true)} aria-label={t("menu")} aria-haspopup="dialog" className="-mr-2 grid size-11 shrink-0 place-items-center rounded-control hover:bg-surface lg:hidden">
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
          <div className="mt-5 grid grid-cols-2 gap-3">
            {signedIn ? <Link href="/business/dashboard" onClick={close} className={buttonClasses("primary", "md", "col-span-2")}>{t("dashboard")}</Link> : (
              <>
                <Link href="/login" onClick={close} className={buttonClasses("secondary")}>{t("signIn")}</Link>
                <Link href="/business/register" onClick={close} className={buttonClasses("primary", "md", "!whitespace-normal")}>{t("register")}</Link>
              </>
            )}
          </div>
        </Dialog>
      )}
    </header>
  );
}
