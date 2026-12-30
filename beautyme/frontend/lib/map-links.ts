import type { Locale } from "@/i18n/routing";
import type { Business, Coordinates } from "@/types/business";

const LANGUAGE: Record<Locale, string> = { uz: "uz_UZ", ru: "ru_RU", en: "en_US" };

// Yandex writes longitude first, except in routes.
const point = ({ lat, lng }: Coordinates) => `${lng},${lat}`;
const pinned = (at: Coordinates, zoom: string) => ({ ll: point(at), z: zoom, pt: `${point(at)},pm2rdm` });

/** A public search link: the photos and reviews stay on the site they were posted to. */
export const yandexMapsSearch = ({ name, location }: Pick<Business, "name" | "location">) =>
  `https://yandex.uz/maps/?${new URLSearchParams({ text: name, ll: point(location), z: "16" })}`;

/** A route from wherever the visitor is. */
export const yandexRoute = ({ lat, lng }: Coordinates) =>
  `https://yandex.uz/maps/?${new URLSearchParams({ rtext: `~${lat},${lng}`, rtt: "auto" })}`;

export const yandexPlace = (at: Coordinates) => `https://yandex.uz/maps/?${new URLSearchParams(pinned(at, "17"))}`;

/** The map that Yandex offers for other sites. It needs no key. */
export const yandexWidget = (at: Coordinates, locale: Locale) =>
  `https://yandex.uz/map-widget/v1/?${new URLSearchParams({ ...pinned(at, "16"), lang: LANGUAGE[locale] })}`;
