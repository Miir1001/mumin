"use client";

import { Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { FormDialog } from "@/components/dashboard/quick-form";
import { buttonClasses } from "@/components/ui/button";
import { Link, usePathname } from "@/i18n/navigation";
import { withNext } from "@/lib/safe-next";
import type { ReportReason } from "@/types/customer";

const ABOUT_BUSINESS: ReportReason[] = ["WRONG_INFO", "FAKE", "BAD_EXPERIENCE", "OFFENSIVE", "OTHER"];
const ABOUT_REVIEW: ReportReason[] = ["FAKE", "OFFENSIVE", "OTHER"];

/** Reports a business or a review. Visitors sign in first, which keeps reports honest. */
export function ReportButton({ target, author, signedIn }: {
  target: { business: string } | { review: number }; author?: string; signedIn: boolean;
}) {
  const t = useTranslations("report");
  const pathname = usePathname();
  const isReview = "review" in target;
  const label = isReview ? t("review", { name: author ?? "" }) : t("business");
  const text = <><Flag aria-hidden className="size-4" />{isReview ? t("action") : label}</>;
  if (!signedIn) return <Link href={withNext("/login", pathname)} aria-label={isReview ? `${t("action")}: ${author}` : undefined} className={buttonClasses("ghost", "sm", "-ml-4 !whitespace-normal text-muted")}>{text}</Link>;
  return (
    <FormDialog
      trigger={text} triggerLabel={isReview ? `${t("action")}: ${author}` : undefined} variant="ghost" className="-ml-4 !whitespace-normal text-muted" title={label} body={t("body")} path="reports" extra={target} confirm={t("send")} doneText={t("sent")}
      fields={[
        { name: "reason", label: t("reasonLabel"), type: "select", options: (isReview ? ABOUT_REVIEW : ABOUT_BUSINESS).map((value) => ({ value, label: t(`reason.${value}`) })) },
        { name: "text", label: t("text"), type: "textarea", maxLength: 1000 },
      ]}
    />
  );
}
