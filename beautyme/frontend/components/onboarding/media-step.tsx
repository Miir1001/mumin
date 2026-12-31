"use client";

import { ImagePlus, LoaderCircle, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type ChangeEvent } from "react";
import type { StepProps } from "@/components/onboarding/wizard";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/ui/field";
import { Photo } from "@/components/ui/photo";
import { send } from "@/lib/browser-api";
import { cx } from "@/lib/cx";
import { useSubmit } from "@/lib/use-submit";
import type { MediaKind, OwnerBusiness, OwnerMedia } from "@/types/owner";

const SLOTS: { kind: MediaKind; max: number }[] = [
  { kind: "COVER", max: 1 }, { kind: "LOGO", max: 1 }, { kind: "INTERIOR", max: Infinity }, { kind: "PORTFOLIO", max: Infinity },
];

/** Photos are saved as soon as they are chosen. */
export function MediaStep({ business, onChange, onNext }: Pick<StepProps, "business" | "onChange"> & { onNext?: () => void }) {
  const t = useTranslations("onboarding");
  const gallery = business.media.filter((m) => m.kind === "INTERIOR" || m.kind === "PORTFOLIO").length;
  return (
    <div className="grid gap-10">
      <p className="rounded-xl bg-surface px-4 py-3 text-sm">{t("media.used", { count: gallery, max: business.max_photos })}</p>
      {SLOTS.map((slot) => <Slot key={slot.kind} {...slot} free={business.max_photos - gallery} business={business} onChange={onChange} />)}
      {onNext && <Button size="lg" className="sm:justify-self-start" onClick={onNext}>{t("next")}</Button>}
    </div>
  );
}

function Slot({ kind, max, free, business, onChange }: Pick<StepProps, "business" | "onChange"> & { kind: MediaKind; max: number; free: number }) {
  const t = useTranslations("onboarding.media");
  const { pending, formError, fieldError, run } = useSubmit();
  const photos = business.media.filter((m) => m.kind === kind);
  const single = max === 1;
  const path = `owner/businesses/${business.id}/photos`;
  const [announcement, setAnnouncement] = useState("");

  /** What is still missing, and whether the listing is still public, the API decides. */
  const refresh = async () => {
    const fresh = await send<OwnerBusiness>("GET", `owner/businesses/${business.id}`);
    onChange(() => fresh);
  };

  const upload = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const files = [...(input.files ?? [])].slice(0, single ? 1 : free);
    await run(async () => {
      for (const file of files) {
        const body = new FormData();
        body.append("kind", kind);
        body.append("image", file);
        const saved = await send<OwnerMedia>("POST", path, body);
        onChange((b) => ({ ...b, media: [...b.media.filter((m) => !single || m.kind !== kind), saved] }));
        setAnnouncement(t("uploaded"));
      }
      await refresh();
    });
    input.value = ""; // The same file can be chosen again after an error.
  };
  const remove = (photo: OwnerMedia) => run(async () => {
    await send("DELETE", `${path}/${photo.id}`);
    onChange((b) => ({ ...b, media: b.media.filter((m) => m.id !== photo.id) }));
    setAnnouncement(t("removed"));
    await refresh();
  });
  const problem = fieldError("image") ?? fieldError("media") ?? formError;

  return (
    <section>
      <h2 className="font-semibold">{t(`${kind}.name`)} {kind === "COVER" && <span className="text-sm font-normal text-muted">({t("required")})</span>}</h2>
      <p className="mt-1 mb-3 text-sm text-muted">{t(`${kind}.hint`)}</p>
      <p role="status" className="sr-only">{announcement}</p>
      {problem && <div className="mb-3"><FormAlert>{problem}</FormAlert></div>}
      <ul className={cx("grid gap-3", kind === "COVER" ? "grid-cols-1" : "grid-cols-2 sm:grid-cols-4")}>
        {photos.map((photo, i) => (
          <li key={photo.id} className={cx("relative overflow-hidden rounded-xl", kind === "COVER" ? "aspect-[21/9]" : "aspect-square")}>
            <Photo src={photo.url} category={business.category} alt={t("photo", { number: i + 1 })} sizes={kind === "COVER" ? "42rem" : "20rem"} />
            <button type="button" disabled={pending} onClick={() => remove(photo)} aria-label={t("remove", { name: t(`${kind}.name`), number: i + 1 })} className="absolute top-2 right-2 grid size-10 place-items-center rounded-full bg-canvas shadow-card hover:bg-surface">
              <X aria-hidden className="size-4.5" />
            </button>
          </li>
        ))}
        {(single ? photos.length === 0 : free > 0) && (
          <li>
            <label className={cx("grid cursor-pointer place-content-center justify-items-center gap-2 rounded-xl border border-dashed border-control p-3 text-center text-sm font-medium hover:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2", kind === "COVER" ? "aspect-[21/9]" : "aspect-square", pending && "pointer-events-none opacity-60")}>
              {pending ? <LoaderCircle aria-hidden className="size-6 animate-spin" /> : <ImagePlus aria-hidden className="size-6" />}
              {pending ? t("uploading") : t("choose")}
              <span className="sr-only">{t(`${kind}.name`)}</span>
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple={!single} disabled={pending} onChange={upload} className="sr-only" />
            </label>
          </li>
        )}
      </ul>
    </section>
  );
}
