"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { useRouter } from "@/i18n/navigation";
import { CITY_RADIUS_KM, distanceKm, TASHKENT_CENTRE } from "@/lib/locations";
import { ORIGIN_COOKIE, parseOrigin, serializeOrigin } from "@/lib/origin";
import type { Coordinates } from "@/types/business";

type Problem = "denied" | "unavailable" | "outside" | null;

type OriginState = {
  /** The visitor's position, or null when they have not shared one. */
  origin: Coordinates | null;
  locating: boolean;
  problem: Problem;
  locate: () => void;
  forget: () => void;
};

const OriginContext = createContext<OriginState>({
  origin: null, locating: false, problem: null, locate: () => {}, forget: () => {},
});

const writeCookie = (value: string, maxAge = "") => {
  document.cookie = `${ORIGIN_COOKIE}=${value}; path=/; SameSite=Lax${maxAge}`;
};

/** Asks for the position only when the visitor requests it. */
export function OriginProvider({ initial, children }: { initial: Coordinates | null; children: ReactNode }) {
  const router = useRouter();
  const [origin, setOrigin] = useState(initial);
  const [problem, setProblem] = useState<Problem>(null);
  const [waiting, setWaiting] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  const forget = () => {
    writeCookie("", "; Max-Age=0");
    setOrigin(null);
    startRefresh(() => router.refresh());
  };

  const locate = () => {
    if (!navigator.geolocation) return setProblem("unavailable");
    setProblem(null);
    setWaiting(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setWaiting(false);
        const here = { lat: coords.latitude, lng: coords.longitude };
        if (distanceKm(here, TASHKENT_CENTRE) > CITY_RADIUS_KM) return setProblem("outside");
        const value = serializeOrigin(here);
        writeCookie(value);
        setOrigin(parseOrigin(value));
        startRefresh(() => router.refresh());
      },
      (error) => {
        setWaiting(false);
        setProblem(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  return (
    <OriginContext value={{ origin, locating: waiting || refreshing, problem, locate, forget }}>{children}</OriginContext>
  );
}

export const useOrigin = () => useContext(OriginContext);
