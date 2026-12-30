import type { Business } from "@/types/business";

type Place = Pick<Business, "name" | "cityName" | "location">;

/** Public search links: the photos and reviews stay on the site they were posted to. */
export const googleMapsSearch = ({ name, cityName }: Place) =>
  `https://www.google.com/maps/search/?${new URLSearchParams({ api: "1", query: `${name}, ${cityName}` })}`;

export const yandexMapsSearch = ({ name, location }: Place) =>
  `https://yandex.uz/maps/?${new URLSearchParams({ text: name, ll: `${location.lng},${location.lat}`, z: "16" })}`;
