"use client";

import { useTranslations } from "next-intl";
import { FilterLinks } from "@/components/dashboard/filter-links";
import { usePathname } from "@/i18n/navigation";

const PAGES = [
  ["overview", "/account"], ["bookings", "/account/bookings"], ["reviews", "/account/reviews"],
  ["notifications", "/account/notifications"], ["profile", "/account/profile"],
] as const;

export function AccountMenu({ unread }: { unread: number }) {
  const t = useTranslations("customer");
  const pathname = usePathname();
  return (
    <FilterLinks
      wrap label={t("menu")} className="mt-4 mb-8"
      items={PAGES.map(([key, href]) => ({ key, href, active: pathname === href, label: key === "notifications" && unread > 0 ? `${t(key)} (${unread})` : t(key) }))}
    />
  );
}
