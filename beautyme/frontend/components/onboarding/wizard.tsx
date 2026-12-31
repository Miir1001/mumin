"use client";

import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { ContactStep } from "@/components/onboarding/contact-step";
import { HoursStep } from "@/components/onboarding/hours-step";
import { IdentityStep } from "@/components/onboarding/identity-step";
import { LocationStep } from "@/components/onboarding/location-step";
import { MediaStep } from "@/components/onboarding/media-step";
import { ReviewStep } from "@/components/onboarding/review-step";
import { ServicesStep } from "@/components/onboarding/services-step";
import { Link, useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { cx } from "@/lib/cx";
import { useSubmit } from "@/lib/use-submit";
import type { OwnerBusiness } from "@/types/owner";

const STEPS = ["identity", "location", "contact", "services", "media", "hours", "review"] as const;
type Step = (typeof STEPS)[number];

/** What every step receives. Saving a step also moves on. */
export type StepProps = {
  business: OwnerBusiness;
  submit: ReturnType<typeof useSubmit>;
  save: (data: object) => void;
  /** Marks unsaved changes that no input event reports, such as a tap on the map. */
  touch: () => void;
  /** Replaces the draft after a change that saved itself, such as a photo. */
  onChange: (change: (business: OwnerBusiness) => OwnerBusiness) => void;
};

export function Wizard({ initial, ownerPhone, options }: { initial: OwnerBusiness | null; ownerPhone: string; options: FilterOptions }) {
  const t = useTranslations("onboarding");
  const router = useRouter();
  const requested = useSearchParams().get("step") as Step | null;
  const [business, setBusiness] = useState(initial);
  const [phone, setPhone] = useState(ownerPhone);
  const submit = useSubmit();
  const [dirty, setDirty] = useState(false);
  const [target, setTarget] = useState<Step | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const strip = useRef<HTMLOListElement>(null);

  const firstOpen = STEPS.find((id) => business?.missing.some((m) => m.step === id)) ?? "review";
  const step: Step = !business ? "identity" : requested && STEPS.includes(requested) ? requested : firstOpen;
  const index = STEPS.indexOf(step);
  const done = (id: Step) => business !== null && id !== "review" && !business.missing.some((m) => m.step === id);

  const open = (id: Step, businessId = business?.id) => {
    submit.setError(null);
    setDirty(false);
    router.push(`/business/onboarding/${businessId}?step=${id}`);
  };

  // A new step starts at its heading, for the eye and for screen readers.
  const shown = useRef(step);
  useEffect(() => {
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
    if (shown.current === step) return;
    shown.current = step;
    heading.current?.focus();
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [step]);

  const save = async (data: object) => {
    const next = target ?? STEPS[index + 1];
    setTarget(null);
    const saved = await submit.run(() => (business
      ? send<OwnerBusiness>("PATCH", `owner/businesses/${business.id}`, data)
      : send<OwnerBusiness>("POST", "owner/businesses", data)));
    if (!saved) return;
    if (!phone) {
      const session = await send<{ user: { phone_number: string } | null }>("GET", "auth/session").catch(() => null);
      setPhone(session?.user?.phone_number ?? "");
    }
    setBusiness(saved);
    open(next, saved.id);
  };

  /** Leaving a step with unsaved changes saves them first. */
  const go = (id: Step) => {
    if (id === step) return;
    const form = document.getElementById(submit.formId) as HTMLFormElement | null;
    if (!dirty || !form) return open(id);
    flushSync(() => setTarget(id)); // The submit handler must already know.
    form.requestSubmit();
  };

  const touch = () => setDirty(true);
  const props = business && { business, submit, save, touch, onChange: (change: (b: OwnerBusiness) => OwnerBusiness) => setBusiness((b) => b && change(b)) };
  return (
    <div className="shell grid gap-x-16 py-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:py-14">
      <nav aria-label={t("steps")} className="min-w-0 self-start lg:sticky lg:top-24">
        <div className="mb-6 lg:hidden">
          <p className="mb-2 text-sm font-medium">{t("progress", { step: index + 1, total: STEPS.length })}</p>
          <div aria-hidden className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full rounded-full bg-accent transition-[width]" style={{ width: `${((index + 1) / STEPS.length) * 100}%` }} /></div>
        </div>
        <ol ref={strip} className="scroll-strip relative -mx-4 mb-8 flex gap-1 px-4 lg:mx-0 lg:grid lg:px-0">
          {STEPS.map((id, i) => (
            <li key={id} className="shrink-0">
              <button
                type="button"
                onClick={() => go(id)}
                disabled={id !== step && (!business || submit.pending)}
                aria-current={id === step ? "step" : undefined}
                className={cx("flex min-h-11 w-full items-center gap-3 rounded-control px-3 text-left text-[0.9375rem] font-medium disabled:opacity-60", id === step ? "bg-surface text-ink" : "text-muted enabled:hover:text-ink")}
              >
                <span className={cx("grid size-6 shrink-0 place-items-center rounded-full border text-xs", done(id) ? "border-success-deep bg-success-deep text-white" : id === step ? "border-ink" : "border-control")}>
                  {done(id) ? <Check aria-hidden className="size-3.5" /> : i + 1}
                </span>
                {t(`${id}.name`)}
                {done(id) && <span className="sr-only">{t("complete")}</span>}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className={cx("min-w-0", step !== "review" && "max-w-2xl")} onChange={touch}>
        <h1 ref={heading} tabIndex={-1} className="text-3xl font-semibold tracking-[-0.025em] outline-none sm:text-4xl">{t(`${step}.title`)}</h1>
        <p className="mt-2 mb-8 max-w-xl text-muted">{t(`${step}.body`)}</p>
        {/* Keyed, so a step never keeps values typed into another one. */}
        <div key={step}>
          {step === "identity" && <IdentityStep business={business} submit={submit} save={save} categories={options.categories} />}
          {props && step === "location" && <LocationStep {...props} districts={options.districts} />}
          {props && step === "contact" && <ContactStep {...props} ownerPhone={phone} />}
          {props && step === "services" && <ServicesStep {...props} />}
          {props && step === "media" && <MediaStep {...props} onNext={() => open("hours")} />}
          {props && step === "hours" && <HoursStep {...props} />}
          {props && step === "review" && <ReviewStep {...props} options={options} onOpen={open} />}
        </div>
        <p className="mt-10 text-sm text-muted">{t("saved")} <Link href="/business/businesses" className="font-medium text-ink underline underline-offset-4">{t("leave")}</Link></p>
      </div>
    </div>
  );
}
