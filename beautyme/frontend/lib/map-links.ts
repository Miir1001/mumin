import type { Business } from "@/types/business";

/** A public search link: the photos and reviews stay on the site they were posted to. */
export const yandexMapsSearch = ({ name, location }: Pick<Business, "name" | "location">) =>
  `https://yandex.uz/maps/?${new URLSearchParams({ text: name, ll: `${location.lng},${location.lat}`, z: "16" })}`;
