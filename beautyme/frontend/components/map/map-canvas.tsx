"use client";

import "maplibre-gl/dist/maplibre-gl.css";

import * as maplibregl from "maplibre-gl";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { groupPins } from "@/lib/group-pins";
import type { Business, Coordinates } from "@/types/business";

export type Bounds = [west: number, south: number, east: number, north: number];

export type MapHandle = {
  zoomBy: (steps: number) => void;
  /** Centres a place in the part of the map its preview leaves free. */
  goTo: (place: Coordinates, zoom?: number) => void;
  /** Jumps to a place, close enough to see the street. */
  focus: (place: Coordinates) => void;
  /** Moves only if the preview would cover the place. */
  reveal: (place: Coordinates) => void;
  /** Zooms in until all of these places are apart. */
  spread: (places: Coordinates[]) => void;
  showCity: () => void;
};

const STYLE_URL = process.env.NEXT_PUBLIC_MAP_STYLE_URL ?? "https://tiles.openfreemap.org/styles/positron";

// The bundler cannot see the worker file MapLibre loads by itself.
maplibregl.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);

const CARD_WIDTH = 368;
const isDesktop = () => window.matchMedia("(min-width: 1024px)").matches;
/** The preview is a card on the left on desktop and a sheet below on mobile. */
const previewOffset = (): [number, number] => (isDesktop() ? [CARD_WIDTH / 2, 0] : [0, -120]);

/** Moves respect the visitor's reduced-motion setting: MapLibre skips the animation. */
export function MapCanvas({ label, bounds, embedded = false, onReady, onBounds, onBackgroundClick, onFailure, children }: {
  label: string;
  /** The city to show. */
  bounds: Bounds;
  /** Inside a scrolling page: moving the map takes two fingers or Ctrl. */
  embedded?: boolean;
  onReady: (handle: MapHandle) => void;
  onBounds?: (bounds: Bounds) => void;
  onBackgroundClick: (at: Coordinates) => void;
  onFailure: () => void;
  children: (map: maplibregl.Map) => ReactNode;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<maplibregl.Map | null>(null);
  const locale = useLocale();
  const t = useTranslations("map");
  // The map outlives renders, so its listeners always call the latest props.
  const callbacks = useRef({ bounds, onReady, onBounds, onBackgroundClick, onFailure });
  useEffect(() => {
    callbacks.current = { bounds, onReady, onBounds, onBackgroundClick, onFailure };
  });

  useEffect(() => {
    let instance: maplibregl.Map;
    try {
      instance = new maplibregl.Map({
        container: container.current!,
        style: STYLE_URL,
        bounds: callbacks.current.bounds,
        fitBoundsOptions: { padding: 24 },
        minZoom: 5,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: false },
        cooperativeGestures: embedded,
        locale: {
          "Map.Title": label,
          "CooperativeGesturesHandler.WindowsHelpText": t("scrollHelp", { key: "Ctrl" }),
          "CooperativeGesturesHandler.MacHelpText": t("scrollHelp", { key: "⌘" }),
          "CooperativeGesturesHandler.MobileHelpText": t("touchHelp"),
        },
      });
    } catch {
      // No WebGL.
      callbacks.current.onFailure();
      return;
    }
    instance.touchZoomRotate.disableRotation();
    const report = () => {
      const b = instance.getBounds();
      callbacks.current.onBounds?.([b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]);
    };
    // The page can settle after the map has measured itself: keep the city in view until something moves the map.
    let moved = false;
    const showCity = () => instance.fitBounds(callbacks.current.bounds, { padding: 24 });
    instance.on("movestart", (e) => {
      if (e.originalEvent) moved = true;
    });
    instance.on("resize", () => {
      if (!moved) instance.fitBounds(callbacks.current.bounds, { padding: 24, animate: false });
    });
    const move = <A extends unknown[]>(run: (...args: A) => void) => (...args: A) => {
      moved = true;
      run(...args);
    };
    let styled = false;
    instance.on("style.load", () => {
      styled = true;
      preferLanguage(instance, locale);
    });
    instance.on("error", () => {
      // Single tiles may fail; only a missing style leaves the map blank.
      if (!styled) callbacks.current.onFailure();
    });
    instance.on("moveend", report);
    instance.on("click", (e) => {
      if (!(e.originalEvent.target as Element).closest("button")) callbacks.current.onBackgroundClick({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });
    callbacks.current.onReady({
      zoomBy: move((steps) => instance.zoomTo(instance.getZoom() + steps)),
      goTo: move((place, zoom) => instance.easeTo({ center: place, zoom: zoom ?? Math.max(instance.getZoom(), 14), offset: previewOffset() })),
      focus: move((place) => instance.jumpTo({ center: place, zoom: Math.max(instance.getZoom(), 15) })),
      reveal: move((place) => {
        const { x, y } = instance.project(place);
        const covered = isDesktop() ? x < CARD_WIDTH + 60 : y > instance.getContainer().clientHeight * 0.55;
        if (covered) instance.easeTo({ center: place, offset: previewOffset() });
      }),
      spread: move((places) => {
        const box = new maplibregl.LngLatBounds();
        places.forEach((place) => box.extend(place));
        const fit = instance.cameraForBounds(box, { padding: 80, maxZoom: 17 });
        instance.easeTo({ center: box.getCenter(), zoom: Math.max(fit?.zoom ?? 0, instance.getZoom() + 1) });
      }),
      showCity,
    });
    setMap(instance);
    report();
    return () => {
      setMap(null);
      instance.remove();
    };
  }, [label, locale, embedded, t]);

  return (
    <>
      {/* Sized by width and height: MapLibre sets its own position. */}
      <div ref={container} className="size-full" />
      {map && children(map)}
    </>
  );
}

export type PlacedPin = { at: Coordinates; width: number; height: number; label: string; business: Business };

/** Groups crowded pins again whenever the zoom changes. */
export function PinGroups({ map, pins, children }: {
  map: maplibregl.Map;
  /** Most important first. */
  pins: PlacedPin[];
  children: (group: { lead: PlacedPin; hidden: PlacedPin[] }) => ReactNode;
}) {
  const [, setZoom] = useState(() => map.getZoom());
  useEffect(() => {
    // Quarter steps: fine enough to look right, coarse enough not to flicker.
    const update = () => setZoom(Math.round(map.getZoom() * 4) / 4);
    map.on("zoom", update);
    return () => {
      map.off("zoom", update);
    };
  }, [map]);
  const placed = pins.map((pin) => {
    const { x, y } = map.project(pin.at);
    return { ...pin, id: pin.business.slug, x, y };
  });
  return groupPins(placed).map(children);
}

/** Shows street and district names in the visitor's language where mapped. */
function preferLanguage(map: maplibregl.Map, locale: string) {
  for (const layer of map.getStyle().layers) {
    if (layer.type !== "symbol") continue;
    const field = JSON.stringify(layer.layout?.["text-field"] ?? "");
    if (!field.includes("name")) continue;
    map.setLayoutProperty(layer.id, "text-field", [
      "coalesce", ["get", `name:${locale}`], ["get", "name"], ["get", "name:latin"],
    ]);
  }
}

/** Renders React content at a coordinate on the map. */
export function MapPin({ map, at, anchor = "center", raised, children }: {
  map: maplibregl.Map; at: Coordinates; anchor?: "center" | "bottom"; raised?: boolean; children: ReactNode;
}) {
  const [element, setElement] = useState<HTMLElement | null>(null);
  const pin = useRef<maplibregl.Marker>(null);
  const { lat, lng } = at;
  useEffect(() => {
    const node = document.createElement("div");
    const marker = new maplibregl.Marker({ element: node, anchor }).setLngLat({ lat, lng }).addTo(map);
    pin.current = marker;
    // MapLibre labels the wrapper as an image; the button inside is the control.
    node.removeAttribute("role");
    node.removeAttribute("aria-label");
    node.removeAttribute("tabindex");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the portal target only exists once the marker does
    setElement(node);
    return () => {
      marker.remove();
    };
  }, [map, lat, lng, anchor]);
  useEffect(() => {
    const node = pin.current?.getElement();
    if (node) node.style.zIndex = raised ? "2" : "";
  }, [element, raised]);
  return element && createPortal(children, element);
}
