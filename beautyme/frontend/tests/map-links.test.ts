import { expect, test } from "vitest";
import { yandexPlace, yandexRoute, yandexWidget } from "@/lib/map-links";

const at = { lat: 41.3111, lng: 69.2797 };
const query = (url: string) => Object.fromEntries(new URL(url).searchParams);

test("Yandex gets longitude first for a pin and latitude first for a route", () => {
  expect(query(yandexWidget(at, "uz"))).toEqual({ ll: "69.2797,41.3111", z: "16", pt: "69.2797,41.3111,pm2rdm", lang: "uz_UZ" });
  expect(query(yandexPlace(at)).pt).toBe("69.2797,41.3111,pm2rdm");
  expect(query(yandexRoute(at))).toEqual({ rtext: "~41.3111,69.2797", rtt: "auto" });
});
