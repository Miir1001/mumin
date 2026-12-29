"use client";

import { Minus, Plus, X } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { BusinessPreview } from "@/components/business/business-preview";
import { BusinessRow } from "@/components/business/business-row";
import { PreviewContext } from "@/components/business/preview-provider";
import { FilterButton } from "@/components/discovery/filter-button";
import type { FilterOptions } from "@/components/discovery/filter-panel";
import { LocateButton, LocateProblem } from "@/components/discovery/locate-button";
import { useOrigin } from "@/components/discovery/origin-provider";
import { SampleNotice } from "@/components/discovery/sample-notice";
import { useFilters } from "@/components/discovery/use-filters";
import { BottomSheet } from "@/components/map/bottom-sheet";
import type { Bounds, MapHandle } from "@/components/map/map-canvas";
import { MapMarker, MoreMarker } from "@/components/map/map-marker";
import { SplitView } from "@/components/map/split-view";
import { Button } from "@/components/ui/button";
import { Skeleton, StateMessage } from "@/components/ui/states";
import { businessesInBounds } from "@/lib/api";
import { cx } from "@/lib/cx";
import { activeFilterCount, toApiParams } from "@/lib/filters";
import { formatNumber } from "@/lib/format";
import { TASHKENT_BOUNDS } from "@/lib/locations";
import type { Business } from "@/types/business";

const MapCanvas = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapCanvas), {
  ssr: false,
  loading: () => <Skeleton className="absolute inset-0 rounded-none" />,
});
const PinGroups = dynamic(() => import("@/components/map/map-canvas").then((m) => m.PinGroups), { ssr: false });
const MapPin = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapPin), { ssr: false });

type Area = { count: number; results: Business[] };

export function MapExplorer({ options }: { options: FilterOptions }) {
  const t = useTranslations();
  const locale = useLocale();
  const { filters, clear } = useFilters();
  const { origin } = useOrigin();

  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [bounds, setBounds] = useState<Bounds>(TASHKENT_BOUNDS);
  const [area, setArea] = useState<Area | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [selected, setSelected] = useState<Business | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [mapFailed, setMapFailed] = useState(false);

  const query = JSON.stringify(toApiParams({ ...filters, page: undefined }, origin));

  // Load what is in view. A newer view cancels the older request.
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus("loading");
      try {
        const params = JSON.parse(query) as Record<string, string>;
        setArea(await businessesInBounds(bounds, params, locale, controller.signal));
        setStatus("ready");
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error("Map search failed", error);
        setStatus("error");
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [bounds, query, locale, attempt]);

  // Follow the district filter and the visitor's own position.
  const district = options.districts.find((d) => d.slug === filters.district);
  const followed = useRef<string | null>(null);
  const target = useMemo(() => district ?? origin, [district, origin]);
  useEffect(() => {
    const key = target ? `${target.lat},${target.lng}` : null;
    if (!handle || followed.current === key) return;
    if (target) handle.goTo(target, 13);
    else if (followed.current) handle.showCity();
    followed.current = key;
  }, [handle, target]);

  const results = useMemo(() => area?.results ?? [], [area]);
  const activeSlug = hovered ?? selected?.slug;
  const pins = useMemo(() => {
    // Keep the open preview's pin even when panning drops it from the results.
    const all = selected && !results.some((b) => b.slug === selected.slug) ? [...results, selected] : results;
    // Paid pins lead their group. Every full pin of theirs says "Sponsored".
    const weight = (b: Business) => (b.slug === activeSlug ? 2 : b.isSponsored ? 1 : 0);
    return all.map((business) => {
      const lowest = business.services.length ? Math.min(...business.services.map((s) => s.price)) : null;
      const label = lowest === null ? business.name : formatNumber(lowest, locale);
      return { at: business.location, business, label, width: label.length * 8 + 60, height: business.isSponsored ? 44 : 32 };
    }).sort((a, b) => weight(b.business) - weight(a.business));
  }, [results, selected, activeSlug, locale]);

  const preview = selected && (
    <>
      <div className="mb-3 flex items-start justify-between gap-3">
        <h2 className="pt-1.5 text-xl leading-snug font-semibold">{selected.name}</h2>
        <button type="button" onClick={() => setSelected(null)} aria-label={t("common.close")} className="-mr-2 grid size-11 shrink-0 place-items-center rounded-full hover:bg-surface">
          <X aria-hidden className="size-5" />
        </button>
      </div>
      <BusinessPreview business={selected} />
    </>
  );

  const map = (
    <div className="relative h-full overflow-hidden bg-surface">
      {mapFailed ? (
        <div className="grid h-full place-items-center"><StateMessage kind="error" title={t("map.mapErrorTitle")} body={t("map.mapErrorBody")} /></div>
      ) : (
        <MapCanvas
          label={t("map.label")}
          onReady={setHandle}
          onBounds={setBounds}
          onBackgroundClick={() => setSelected(null)}
          onFailure={() => setMapFailed(true)}
        >
          {(instance) => (
            <>
              {origin && (
                <MapPin map={instance} at={origin}>
                  <span className="block size-4 rounded-full border-3 border-white bg-[#2f6fde] shadow-card"><span className="sr-only">{t("map.you")}</span></span>
                </MapPin>
              )}
              <PinGroups map={instance} pins={pins}>
                {({ lead: { business: b, label }, hidden }) => {
                  const active = b.slug === activeSlug;
                  return (
                    <MapPin key={b.slug} map={instance} at={b.location} raised={active}>
                      <MapMarker
                        kind={b.isSponsored ? "sponsored" : "standard"}
                        name={b.name}
                        price={label}
                        sponsoredLabel={t("common.sponsored")}
                        selected={active}
                        onClick={() => { setSelected(b); handle?.reveal(b.location); }}
                      />
                      {hidden.length > 0 && (
                        <MoreMarker
                          count={hidden.length}
                          label={t("map.more", { count: hidden.length })}
                          onClick={() => handle?.spread([b.location, ...hidden.map((pin) => pin.at)])}
                        />
                      )}
                    </MapPin>
                  );
                }}
              </PinGroups>
            </>
          )}
        </MapCanvas>
      )}
      <div className="absolute top-3 left-3 z-10 flex flex-col items-start gap-2">
        <div className="flex flex-wrap gap-2 pr-32 lg:pr-0">
          <FilterButton {...options} className="shadow-card" />
          <LocateButton className="bg-canvas shadow-card" />
        </div>
        <LocateProblem className="max-w-72 rounded-xl bg-canvas px-3 py-2 shadow-card" />
      </div>
      {!mapFailed && (
        <div className="absolute right-3 bottom-10 grid overflow-hidden rounded-control bg-canvas shadow-card">
          <button type="button" onClick={() => handle?.zoomBy(1)} aria-label={t("map.zoomIn")} className="grid size-11 place-items-center border-b border-line hover:bg-surface"><Plus aria-hidden className="size-5" /></button>
          <button type="button" onClick={() => handle?.zoomBy(-1)} aria-label={t("map.zoomOut")} className="grid size-11 place-items-center hover:bg-surface"><Minus aria-hidden className="size-5" /></button>
        </div>
      )}
      {preview && (
        <>
          <section aria-label={t("map.preview")} className="absolute bottom-10 left-4 z-10 hidden max-h-[calc(100%-7rem)] w-88 overflow-y-auto rounded-card bg-canvas p-5 shadow-float lg:block">{preview}</section>
          <div className="lg:hidden"><BottomSheet key={selected.slug} label={t("map.preview")} handleLabel={t("map.resize")}>{preview}</BottomSheet></div>
        </>
      )}
    </div>
  );

  const list = (
    <div className="px-4 pt-4 pb-10 sm:px-6 max-lg:pt-16">
      <h2 className="sr-only">{t("map.list")}</h2>
      <p role="status" className={cx("text-lg font-semibold transition-opacity", status === "loading" && area && "opacity-50")}>
        {area ? t("map.inView", { count: area.count }) : status === "loading" ? t("results.loading") : ""}
      </p>
      {area && area.count > results.length && <p className="mt-1 text-sm text-muted">{t("map.truncated", { shown: results.length, count: area.count })}</p>}
      {status === "error" && <StateMessage kind="error" title={t("results.errorTitle")} body={t("results.errorBody")} action={<Button variant="secondary" onClick={() => setAttempt(attempt + 1)}>{t("errors.retry")}</Button>} />}
      {status === "ready" && results.length === 0 && (
        <StateMessage kind="empty" title={t("map.emptyTitle")} body={t("map.emptyBody")} action={
          <div className="flex flex-wrap justify-center gap-3">
            {activeFilterCount(filters) > 0 && <Button onClick={clear}>{t("filters.clear")}</Button>}
            <Button variant="secondary" onClick={() => handle?.showCity()}>{t("map.wholeCity")}</Button>
          </div>
        } />
      )}
      {!area && status === "loading" && <div className="mt-4 grid gap-4">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-18" />)}</div>}
      {status !== "error" && results.length > 0 && (
        <>
          <div className="mt-3"><SampleNotice businesses={results} /></div>
          <ul className="divide-y divide-line">
            {results.map((b) => (
              <li key={b.slug} onPointerEnter={() => setHovered(b.slug)} onPointerLeave={() => setHovered(null)}><BusinessRow business={b} /></li>
            ))}
          </ul>
        </>
      )}
    </div>
  );

  return (
    <SplitView labels={{ showMap: t("map.showMap"), showList: t("map.showList") }}>
      {(showMap) => ({
        map,
        list: (
          <PreviewContext value={(b) => { setSelected(b); handle?.goTo(b.location); showMap(); }}>{list}</PreviewContext>
        ),
      })}
    </SplitView>
  );
}
