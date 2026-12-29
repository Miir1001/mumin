"use client";

import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { FormDialog } from "@/components/dashboard/quick-form";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { AccessPanel } from "@/components/editor/access-panel";
import { EmployeesPanel } from "@/components/editor/employees-panel";
import { OffersPanel } from "@/components/editor/offers-panel";
import { ContactStep } from "@/components/onboarding/contact-step";
import { HoursStep } from "@/components/onboarding/hours-step";
import { IdentityStep } from "@/components/onboarding/identity-step";
import { LocationStep } from "@/components/onboarding/location-step";
import { MediaStep } from "@/components/onboarding/media-step";
import { ServicesStep } from "@/components/onboarding/services-step";
import { StepAction } from "@/components/onboarding/step-form";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Link, usePathname, useRouter } from "@/i18n/navigation";
import { RequestError, send } from "@/lib/browser-api";
import { cx } from "@/lib/cx";
import { formatPhone } from "@/lib/format";
import { useSubmit } from "@/lib/use-submit";
import type { ChangeField, OwnerBusiness, OwnerEmployee, OwnerManagers, OwnerOffer } from "@/types/owner";

const TABS = ["identity", "location", "contact", "services", "media", "hours", "employees", "offers", "access"] as const;
type Tab = (typeof TABS)[number];

/**
 * Edits a listing that has left the draft stage. The Super Admin saves everything
 * at once; an owner's sensitive changes become requests. The API enforces both.
 */
/** Tabs without a Save button of their own. */
const SELF_SAVING: string[] = ["media", "employees", "offers", "access"];

export function BusinessEditor({ initial, employees, offers, offersAllowed, managers = null, options, pending = [], asAdmin = false }: {
  initial: OwnerBusiness; employees: OwnerEmployee[]; offers: OwnerOffer[]; offersAllowed: boolean;
  /** Null unless the visitor is the primary owner. */
  managers?: OwnerManagers | null; options: FilterOptions; pending?: ChangeField[]; asAdmin?: boolean;
}) {
  const t = useTranslations("editor");
  const panel = useTranslations("panel");
  const router = useRouter();
  const pathname = usePathname();
  const requested = useSearchParams().get("tab") as Tab | null;
  const tabs = asAdmin ? TABS.slice(0, -1) : TABS;
  const tab = requested && tabs.includes(requested) ? requested : "identity";
  const [business, setBusiness] = useState(initial);
  const [version, setVersion] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [leavingTo, setLeavingTo] = useState<Tab | null>(null);
  const [notice, setNotice] = useState<"saved" | "sent" | null>(null);
  const status = useRef<HTMLParagraphElement>(null);
  const strip = useRef<HTMLUListElement>(null);
  const submit = useSubmit();
  const path = `owner/businesses/${business.id}`;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // An edit can put the listing on hold. The page then replaces this editor.
  useEffect(() => {
    if (business.is_withheld && !asAdmin) router.refresh();
  }, [business.is_withheld, asAdmin, router]);

  useEffect(() => {
    strip.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "center", block: "nearest" });
  }, [tab]);

  useEffect(() => {
    if (notice) status.current?.focus();
  }, [notice, version]);

  const open = (next: Tab) => {
    submit.setError(null);
    setDirty(false);
    setLeavingTo(null);
    setNotice(null);
    router.push(`${pathname}?tab=${next}`, { scroll: false });
  };
  const finish = (result: "saved" | "sent") => {
    setNotice(result);
    setDirty(false);
    // New rows now have ids, so the form starts again from what was stored.
    setVersion((v) => v + 1);
    router.refresh();
  };
  const save = async (data: object) => {
    setNotice(null);
    const saved = await submit.run(() => send<OwnerBusiness>("PATCH", path, data));
    if (!saved) return;
    setBusiness(saved);
    finish("saved");
  };
  const requestMove = async (data: object) => {
    setNotice(null);
    const sent = await submit.run(async () => {
      try {
        await send("POST", `${path}/change-requests`, { field: "LOCATION", value: (data as { location: object }).location });
        return true;
      } catch (error) {
        if (!(error instanceof RequestError)) throw error;
        const [first] = error.errors;
        if (first?.field === "field") throw new RequestError(error.status, first.code);
        // The step names its fields the way the full listing does.
        throw new RequestError(error.status, error.code, error.errors.map((e) => ({ ...e, field: `location.${e.field}` })), error.retryAfter);
      }
    });
    if (sent) finish("sent");
  };

  const touch = () => {
    setDirty(true);
    setNotice(null);
  };
  const props = { business, submit, save, touch, onChange: (change: (b: OwnerBusiness) => OwnerBusiness) => setBusiness(change) };
  const reviewed = tab === "location" && !asAdmin;
  const lockedName = !asAdmin && business.is_identity_verified;
  const lockedPhone = !asAdmin && business.is_phone_verified;
  const waiting = (field: ChangeField) => pending.includes(field);
  const inReview = <Info>{t("pending")} <Link href="/business/change-requests" className="font-medium underline underline-offset-4">{t("seeRequests")}</Link></Info>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <nav aria-label={panel("sections")}>
        <ul ref={strip} className="scroll-strip relative -mx-4 flex gap-1 border-b border-line px-4 sm:mx-0 sm:px-0">
          {tabs.map((id) => (
            <li key={id} className="shrink-0">
              <button
                type="button"
                aria-current={id === tab ? "page" : undefined}
                onClick={() => { if (id !== tab) { if (dirty) setLeavingTo(id); else open(id); } }}
                className={cx("min-h-11 border-b-2 px-3 text-[0.9375rem] font-medium whitespace-nowrap", id === tab ? "border-ink" : "border-transparent text-muted hover:text-ink")}
              >
                {t(`tabs.${id}`)}
              </button>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-label={t(`tabs.${tab}`)} className="grid max-w-3xl grid-cols-[minmax(0,1fr)] gap-6 rounded-card border border-line bg-canvas p-4 sm:p-7">
        <p ref={status} role="status" tabIndex={-1} className={cx("outline-none", notice && "rounded-xl bg-success-soft px-4 py-3 text-sm text-success-deep", !notice && "sr-only")}>
          {notice && (notice === "saved" ? panel("saved") : t("sent"))}
        </p>
        {tab === "identity" && lockedName && (
          waiting("NAME") ? inReview : (
            <Locked label={t("nameStatus")} value={business.name} note={t("verifiedName")}>
              <FormDialog trigger={t("requestChange")} title={t("newName")} path={`${path}/change-requests`} extra={{ field: "NAME" }} wrap="value" fields={[{ name: "name", label: t("newName"), maxLength: 120 }]} confirm={t("sendForReview")} />
            </Locked>
          )
        )}
        {tab === "contact" && lockedPhone && (
          waiting("PHONE") ? inReview : (
            <Locked label={t("phoneStatus")} value={formatPhone(business.phone)} note={t("verifiedPhone")}>
              <FormDialog trigger={t("requestChange")} title={t("newPhone")} path={`${path}/change-requests`} extra={{ field: "PHONE" }} wrap="value" fields={[{ name: "phone", label: t("newPhone"), type: "tel" }]} confirm={t("sendForReview")} />
            </Locked>
          )
        )}
        {reviewed && (waiting("LOCATION") ? inReview : <Info>{t("locationReview")}</Info>)}
        {!SELF_SAVING.includes(tab) && <StepAction value={reviewed ? t("sendForReview") : panel("save")}>
          {/* Keyed, so a tab never keeps values typed into another one. */}
          <div key={`${tab}${version}`} onChange={touch}>
            {tab === "identity" && <IdentityStep {...props} categories={options.categories} lockedName={lockedName} />}
            {tab === "location" && <LocationStep {...props} save={reviewed ? requestMove : save} districts={options.districts} />}
            {tab === "contact" && <ContactStep {...props} ownerPhone="" lockedPhone={lockedPhone} />}
            {tab === "services" && <ServicesStep {...props} />}
            {tab === "hours" && <HoursStep {...props} />}
          </div>
        </StepAction>}
        {tab === "media" && <MediaStep business={business} onChange={props.onChange} />}
        {tab === "employees" && <EmployeesPanel business={business} initial={employees} />}
        {tab === "offers" && <OffersPanel business={business} offers={offers} allowed={offersAllowed} />}
        {tab === "access" && <AccessPanel business={business} pending={pending} managers={managers} />}
      </section>
      {leavingTo && (
        <Dialog title={panel("discardTitle")} onClose={() => setLeavingTo(null)}>
          <p className="text-muted">{panel("discardBody")}</p>
          <div className="mt-6 grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={() => setLeavingTo(null)}>{panel("stay")}</Button>
            <Button onClick={() => open(leavingTo)}>{panel("discard")}</Button>
          </div>
        </Dialog>
      )}
    </div>
  );
}

const Info = ({ children }: { children: ReactNode }) => <p className="rounded-xl bg-surface px-4 py-3 text-sm">{children}</p>;

function Locked({ label, value, note, children }: { label: string; value: string; note: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface p-4">
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        <p className="font-medium break-words">{value}</p>
        <p className="mt-1 text-sm text-muted">{note}</p>
      </div>
      {children}
    </div>
  );
}
