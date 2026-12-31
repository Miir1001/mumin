"use client";

import { MapPin as PinIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import type { MapHandle } from "@/components/map/map-canvas";
import { ZoomButtons } from "@/components/map/zoom-buttons";
import { Skeleton, StateMessage } from "@/components/ui/states";
import { launchCity } from "@/lib/locations";
import type { Coordinates } from "@/types/business";

const MapCanvas = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapCanvas), {
  ssr: false,
  loading: () => <Skeleton className="absolute inset-0 rounded-none" />,
});
const MapPin = dynamic(() => import("@/components/map/map-canvas").then((m) => m.MapPin), { ssr: false });

/** One place on a map. With onPick, a tap moves the pin. */
export function LocationMap({ label, at, view, onPick }: {
  label: string;
  at: Coordinates | null;
  /** Where to look before a pin is placed. */
  view?: Coordinates;
  onPick?: (at: Coordinates) => void;
}) {
  const t = useTranslations("map");
  const locale = useLocale();
  const [handle, setHandle] = useState<MapHandle | null>(null);
  const [failed, setFailed] = useState(false);
  const focus = at ?? view;
  const lat = focus?.lat;
  const lng = focus?.lng;
  useEffect(() => {
    if (handle && lat !== undefined && lng !== undefined) handle.focus({ lat, lng });
  }, [handle, lat, lng]);

  if (failed) return <StateMessage kind="error" title={t("mapErrorTitle")} body={onPick ? t("pickErrorBody") : undefined} />;
  return (
    <div className="relative h-80 overflow-hidden rounded-card border border-line bg-surface sm:h-96">
      <MapCanvas embedded label={label} bounds={launchCity(locale).bounds} onReady={setHandle} onFailure={() => setFailed(true)} onBackgroundClick={(place) => onPick?.(place)}>
        {(map) => at && (
          <MapPin map={map} at={at} anchor="bottom">
            <PinIcon aria-hidden className="size-10 fill-accent text-ink drop-shadow" strokeWidth={1.5} />
          </MapPin>
        )}
      </MapCanvas>
      <ZoomButtons onZoom={(steps) => handle?.zoomBy(steps)} />
    </div>
  );
}
