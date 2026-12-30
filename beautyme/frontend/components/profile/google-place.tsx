"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { credit, element, GooglePanel, googleReady } from "@/components/google/panel";

/** Photos, rating, hours and reviews of one place, live from Google. */
export function GooglePlace({ id }: { id: string }) {
  const t = useTranslations("unclaimed");
  const [failed, setFailed] = useState(!googleReady);
  if (failed) return null;
  return (
    <section className="min-w-0">
      <h2 className="mb-1 text-xl font-semibold tracking-[-0.01em]">{t("panelTitle")}</h2>
      <p className="mb-4 text-sm text-muted">{t("panelNote")}</p>
      <GooglePanel id={id} onFail={() => setFailed(true)} content={() => element("gmp-place-details", {},
        element("gmp-place-details-place-request", { place: id }),
        // The address, phone and website are already on the page.
        element("gmp-place-media", { "lightbox-preferred": "" }),
        element("gmp-place-rating"), element("gmp-place-opening-hours"), element("gmp-place-reviews"), credit(),
      )} />
    </section>
  );
}
