"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import type { StepProps } from "@/components/onboarding/wizard";
import { BusinessProfile } from "@/components/profile/business-profile";
import { Button, buttonClasses } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { StateMessage } from "@/components/ui/states";
import { Link } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { draftToProfile } from "@/lib/owner-preview";
import type { OwnerBusiness, StepId } from "@/types/owner";

export function ReviewStep({ business, submit, onChange, options, onOpen }: StepProps & {
  options: FilterOptions; onOpen: (step: StepId) => void;
}) {
  const t = useTranslations("onboarding");
  const locale = useLocale();
  const [confirmed, setConfirmed] = useState(false);

  if (business.publication_status !== "DRAFT") {
    const live = business.publication_status === "PUBLISHED";
    return (
      <StateMessage
        headingLevel="h2"
        kind={live ? "success" : "empty"}
        title={t(live ? "review.publishedTitle" : "review.checkingTitle")}
        body={t(live ? "review.publishedBody" : "review.checkingBody")}
        action={live
          ? <Link href={`/business/${business.slug}`} className={buttonClasses("primary")}>{t("review.view")}</Link>
          : <Link href="/business/businesses" className={buttonClasses("primary")}>{t("review.toList")}</Link>}
      />
    );
  }

  const publish = async () => {
    const result = await submit.run(() => send<OwnerBusiness>("POST", `owner/businesses/${business.id}/publish`));
    if (!result) return;
    onChange(() => result);
    window.scrollTo({ top: 0, behavior: "instant" });
  };
  const ready = business.missing.length === 0;
  const alert = submit.formError ?? (submit.error && t("review.refused"));
  return (
    <div className="grid gap-8">
      {ready ? (
        <div className="grid gap-5 rounded-card bg-surface p-5 sm:p-6">
          <label className="flex items-start gap-3">
            <input type="checkbox" checked={confirmed} onChange={(e) => setConfirmed(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-ink" />
            {t("review.confirm")}
          </label>
          {alert && <FormAlert>{alert}</FormAlert>}
          <Button size="lg" disabled={!confirmed || submit.pending} onClick={publish} className="sm:justify-self-start">{t("review.publish")}</Button>
        </div>
      ) : (
        <section className="rounded-card bg-warning-soft p-5 sm:p-6">
          <h2 className="font-semibold text-warning-deep">{t("review.missingTitle")}</h2>
          <ul className="mt-2 grid gap-1">
            {business.missing.map(({ step, code }) => (
              <li key={code}>
                <button type="button" onClick={() => onOpen(step)} className="min-h-10 text-left underline underline-offset-4">{t(`missing.${code as "phone_missing"}`)}</button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-label={t("review.preview")} className="rounded-card border border-line p-4 sm:p-8">
        <p className="mb-5 text-sm font-medium text-muted">{t("review.preview")}</p>
        <BusinessProfile business={draftToProfile(business, options, locale)} headingLevel="h2" />
      </section>
    </div>
  );
}
