"use client";

import {
  Building2, ChartColumn, ClipboardList, CreditCard, Images, LayoutDashboard, MapPin, Megaphone, Plus, ReceiptText, ScrollText, Settings, Tags, Users,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { LogoutButton } from "@/components/account/logout-button";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { LanguageSwitcher } from "@/components/layout/language-switcher";
import { Logo } from "@/components/layout/logo";
import { Link } from "@/i18n/navigation";

function Brand({ children }: { children?: ReactNode }) {
  const t = useTranslations("nav");
  return (
    <span className="grid gap-1">
      <Link href="/" aria-label={t("home")} className="inline-flex rounded-lg"><Logo /></Link>
      {children && <span className="text-sm text-muted max-lg:hidden">{children}</span>}
    </span>
  );
}

const Tools = () => <div className="flex items-center lg:grid lg:justify-items-start"><LanguageSwitcher /><LogoutButton /></div>;

export function OwnerFrame({ children }: { children: ReactNode }) {
  const t = useTranslations();
  return (
    <DashboardShell
      brand={<Brand />}
      navLabel={t("nav.dashboardMenu")}
      tools={<Tools />}
      items={[
        { href: "/business/dashboard", label: t("owner.overview"), icon: LayoutDashboard },
        { href: "/business/businesses", label: t("owner.title"), icon: Building2 },
        { href: "/business/analytics", label: t("stats.title"), icon: ChartColumn },
        { href: "/business/promotions", label: t("ads.title"), icon: Megaphone },
        { href: "/business/subscription", label: t("billing.title"), icon: CreditCard },
        { href: "/business/onboarding", label: t("owner.add"), icon: Plus },
        { href: "/business/change-requests", label: t("owner.requests"), icon: ClipboardList },
        { href: "/business/settings", label: t("account.settings"), icon: Settings },
      ]}
    >
      {children}
    </DashboardShell>
  );
}

export function AdminFrame({ children }: { children: ReactNode }) {
  const t = useTranslations("admin");
  return (
    <DashboardShell
      brand={<Brand>{t("label")}</Brand>}
      navLabel={t("label")}
      tools={<Tools />}
      items={[
        { href: "/admin", label: t("nav.overview"), icon: LayoutDashboard },
        { href: "/admin/businesses", label: t("nav.businesses"), icon: Building2 },
        { href: "/admin/change-requests", label: t("nav.requests"), icon: ClipboardList },
        { href: "/admin/owners", label: t("nav.owners"), icon: Users },
        { href: "/admin/subscriptions", label: t("nav.subscriptions"), icon: CreditCard },
        { href: "/admin/payments", label: t("nav.payments"), icon: ReceiptText },
        { href: "/admin/advertisements", label: t("nav.ads"), icon: Megaphone },
        { href: "/admin/analytics", label: t("nav.analytics"), icon: ChartColumn },
        { href: "/admin/categories", label: t("nav.categories"), icon: Tags },
        { href: "/admin/locations", label: t("nav.locations"), icon: MapPin },
        { href: "/admin/content", label: t("nav.content"), icon: Images },
        { href: "/admin/settings", label: t("nav.settings"), icon: Settings },
        { href: "/admin/audit-logs", label: t("nav.audit"), icon: ScrollText },
      ]}
    >
      {children}
    </DashboardShell>
  );
}
