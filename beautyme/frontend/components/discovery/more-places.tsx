"use client";

import { Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { credit, element, GooglePanel, googleReady } from "@/components/google/panel";
import { Button } from "@/components/ui/button";

/**
 * More places of the same kind, live from Google: its terms forbid copying them into our own list. Each opening counts against the key's quota, so it waits for a click.
 */
export function MorePlaces({ query, city }: { query: string; city: string }) {
  const t = useTranslations("morePlaces");
  const [opened, setOpened] = useState("");
  const [failed, setFailed] = useState(false);
  if (!googleReady) return null;
  return (
    <section aria-labelledby="more-places-title" className="mt-16 min-w-0 border-t border-line pt-10">
      <h2 id="more-places-title" className="text-2xl font-semibold tracking-[-0.02em]">{t("title", { city })}</h2>
      <p className="mt-1 mb-5 max-w-xl text-muted">{t("body")}</p>
      {failed ? <p role="status">{t("failed")}</p> : opened === query ? (
        <GooglePanel id={query} className="h-[40rem]" onFail={() => setFailed(true)} content={() => element("gmp-place-search", {},
          element("gmp-place-text-search-request", { "text-query": query, "max-result-count": "20" }),
          element("gmp-place-content-config", {},
            element("gmp-place-media"), element("gmp-place-rating"), element("gmp-place-address"), credit(),
          ),
        )} />
      ) : <Button variant="secondary" onClick={() => setOpened(query)}><Plus aria-hidden className="size-4" />{t("show")}</Button>}
    </section>
  );
}
