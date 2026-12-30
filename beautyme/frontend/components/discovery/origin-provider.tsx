"use client";

import { createContext, useContext, useState, useTransition, type ReactNode } from "react";
import { usePathname, useRouter } from "@/i18n/navigation";
import { originIn } from "@/lib/locations";
import { CITY_COOKIE, ORIGIN_COOKIE, parseOrigin, serializeOrigin } from "@/lib/origin";
import type { City, Coordinates } from "@/types/business";

type Problem = "denied" | "unavailable" | "outside" | null;

type OriginState = {
  /** Slug of the chosen city. */
  city: string;
  cities: City[];
  chooseCity: (slug: string) => void;
  /** The visitor's position in the chosen city, or null when it is unknown or elsewhere. */
  origin: Coordinates | null;
  locating: boolean;
  problem: Problem;
  locate: () => void;
  forget: () => void;
};

const OriginContext = createContext<OriginState>({
  city: "", cities: [], chooseCity: () => {}, origin: null, locating: false, problem: null, locate: () => {}, forget: () => {},
});

const YEAR = "; Max-Age=31536000";

const writeCookie = (name: string, value: string, maxAge = "") => {
  document.cookie = `${name}=${value}; path=/; SameSite=Lax${maxAge}`;
};

/** The chosen city and position. Asks for the position only when the visitor requests it. */
export function OriginProvider({ initial, city, cities, children }: {
  initial: Coordinates | null; city: string; cities: City[]; children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [origin, setOrigin] = useState(initial);
  const [problem, setProblem] = useState<Problem>(null);
  const [waiting, setWaiting] = useState(false);
  const [refreshing, startRefresh] = useTransition();

  const chooseCity = (slug: string) => {
    writeCookie(CITY_COOKIE, slug, YEAR);
    setProblem(null);
    // A district and a page number belong to the city that is left.
    const query = new URLSearchParams(window.location.search);
    query.delete("district");
    query.delete("page");
    startRefresh(() => {
      router.replace(query.size ? `${pathname}?${query}` : pathname, { scroll: false });
      router.refresh();
    });
  };

  const forget = () => {
    writeCookie(ORIGIN_COOKIE, "", "; Max-Age=0");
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
        const nearest = cities.find((c) => originIn(here, c));
        if (!nearest) return setProblem("outside");
        const value = serializeOrigin(here);
        writeCookie(ORIGIN_COOKIE, value);
        setOrigin(parseOrigin(value));
        if (nearest.slug === city) startRefresh(() => router.refresh());
        else chooseCity(nearest.slug);
      },
      (error) => {
        setWaiting(false);
        setProblem(error.code === error.PERMISSION_DENIED ? "denied" : "unavailable");
      },
      { timeout: 10_000, maximumAge: 300_000 },
    );
  };

  const current = cities.find((c) => c.slug === city);
  return (
    <OriginContext value={{ city, cities, chooseCity, origin: current ? originIn(origin, current) : origin, locating: waiting || refreshing, problem, locate, forget }}>{children}</OriginContext>
  );
}

export const useOrigin = () => useContext(OriginContext);
