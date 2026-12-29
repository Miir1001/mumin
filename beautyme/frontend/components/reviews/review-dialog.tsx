"use client";

import { Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FormAlert, TextArea } from "@/components/ui/field";
import { useRouter } from "@/i18n/navigation";
import { send } from "@/lib/browser-api";
import { cx } from "@/lib/cx";
import { useSubmit } from "@/lib/use-submit";

/** Writes a review for a visit, or changes an existing one. */
export function ReviewDialog({ name, appointment, review }: {
  name: string; appointment?: number; review?: { id: number; rating: number; text: string };
}) {
  const t = useTranslations("reviews");
  const router = useRouter();
  const submit = useSubmit();
  const [open, setOpen] = useState(false);
  const [rating, setRating] = useState(review?.rating ?? 0);
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = { rating: rating || null, text: new FormData(event.currentTarget).get("text") };
    const done = await submit.run(() => (review
      ? send<object>("PATCH", `customer/reviews/${review.id}`, body)
      : send<object>("POST", "customer/reviews", { ...body, appointment })));
    if (!done) return;
    setOpen(false);
    router.refresh();
  };
  const ratingError = submit.fieldError("rating");
  return (
    <>
      <Button variant={review ? "secondary" : "primary"} size="sm" aria-haspopup="dialog" onClick={() => setOpen(true)}>{t(review ? "edit" : "write")}</Button>
      {open && (
        <Dialog title={t("writeTitle", { name })} onClose={() => setOpen(false)}>
          <form id={submit.formId} onSubmit={save} noValidate className="grid gap-5">
            {submit.formError && <FormAlert>{submit.formError}</FormAlert>}
            <div role="radiogroup" aria-labelledby={`${submit.formId}-rating`} aria-invalid={ratingError ? true : undefined} tabIndex={-1} className="outline-none">
              <p id={`${submit.formId}-rating`} className="text-sm font-medium">{t("rating")}</p>
              <div className="relative mt-1 -ml-2 flex">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="relative grid size-12 cursor-pointer place-items-center rounded-lg has-focus-visible:outline-2 has-focus-visible:outline-ink">
                    <input type="radio" name="rating" value={n} checked={rating === n} onChange={() => { setRating(n); submit.setError(null); }} className="sr-only" />
                    <Star aria-hidden className={cx("size-8", n <= rating ? "fill-accent text-accent" : "text-control")} />
                    <span className="sr-only">{t("stars", { stars: n })}</span>
                  </label>
                ))}
              </div>
              {ratingError && <p className="text-sm text-error-deep">{ratingError}</p>}
            </div>
            <TextArea name="text" label={t("text")} hint={t("shown")} maxLength={2000} defaultValue={review?.text} error={submit.fieldError("text")} />
            <Button type="submit" disabled={submit.pending}>{t("publish")}</Button>
          </form>
        </Dialog>
      )}
    </>
  );
}
