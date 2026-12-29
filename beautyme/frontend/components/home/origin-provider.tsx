"use client";

import { createContext, useContext, useState, type ReactNode } from "react";
import { CITY_RADIUS_KM, distanceKm, TASHKENT_CENTRE } from "@/lib/locations";
import type { Coordinates } from "@/types/business";

type Status = "idle" | "locating" | "located" | "denied" | "unavailable" | "outside";

const OriginContext = createContext<{ origin: Coordinates; status: Status; locate: () => void }>({
  origin: TASHKENT_CENTRE, status: "idle", locate: () => {},
});

/**
 * Where distances are measured from. Permission is requested only when the
 * visitor asks, and the position stays in memory in this tab.
 */
export function OriginProvider({ children }: { children: ReactNode }) {
  const [origin, setOrigin] = useState(TASHKENT_CENTRE);
  const [status, setStatus] = useState<Status>("idle");

  const locate = () => {
    if (!navigator.geolocation) return setStatus("unavailable");
    setStatus("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        const here = { lat: coords.latitude, lng: coords.longitude };
        if (distanceKm(here, TASHKENT_CENTRE) > CITY_RADIUS_KM) {
          setOrigin(TASHKENT_CENTRE);
          setStatus("outside");
        } else {
          setOrigin(here);
          setStatus("located");
        }
      },
      (error) => setStatus(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable"),
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return <OriginContext value={{ origin, status, locate }}>{children}</OriginContext>;
}

export const useOrigin = () => useContext(OriginContext);
