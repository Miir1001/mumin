import { describe, expect, it } from "vitest";
import { filterHref, parseFilters, toApiParams } from "@/lib/filters";
import { formatDecimal, formatNumber } from "@/lib/format";
import { groupPins } from "@/lib/group-pins";
import { isOpenAt } from "@/lib/hours";
import { boundsOf, distanceKm, launchCity, originIn, placeAt } from "@/lib/locations";
import { parseOrigin, serializeOrigin } from "@/lib/origin";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import uz from "@/messages/uz.json";
import type { DayHours } from "@/types/business";

describe("opening hours (Asia/Tashkent)", () => {
  const weekdays: DayHours[] = [...Array<DayHours>(6).fill([540, 1260]), null];
  it("uses Tashkent time, not the visitor's", () => {
    // Monday 2026-12-28, 04:00 UTC = 09:00 in Tashkent.
    expect(isOpenAt(weekdays, Date.UTC(2026, 11, 28, 4, 0))).toBe(true);
    expect(isOpenAt(weekdays, Date.UTC(2026, 11, 28, 3, 59))).toBe(false);
    expect(isOpenAt(weekdays, Date.UTC(2026, 11, 28, 16, 0))).toBe(false);
  });
  it("respects closed days", () => {
    expect(isOpenAt(weekdays, Date.UTC(2026, 11, 27, 7, 0))).toBe(false);
  });
  it("stays open past midnight for late closers", () => {
    const late: DayHours[] = Array<DayHours>(7).fill([600, 1500]); // 10:00–01:00
    expect(isOpenAt(late, Date.UTC(2026, 11, 28, 19, 30))).toBe(true); // 00:30
    expect(isOpenAt(late, Date.UTC(2026, 11, 28, 20, 30))).toBe(false); // 01:30
  });
});

describe("filters in the URL", () => {
  it("survive a round trip", () => {
    const filters = { q: "soch olish", district: "mirabad", price: "100000-200000", open: "now" } as const;
    const href = filterHref("/search", filters);
    expect(parseFilters(new URLSearchParams(href.split("?")[1]))).toEqual(filters);
  });
  it("drop anything malformed", () => {
    expect(parseFilters({ sort: "x", radius: "9999", page: "-1", category: "a b<", price: "1-2", min_rating: "9", q: "  " })).toEqual({});
    expect(parseFilters({ category: ["nails", "hair"] })).toEqual({ category: "nails" });
  });
  it("become API parameters", () => {
    expect(toApiParams({ price: "-100000" }, null)).toEqual({ max_price: "100000" });
    expect(toApiParams({ price: "400000-", sort: "nearest" }, { lat: 41.3, lng: 69.2 }))
      .toEqual({ min_price: "400000", sort: "nearest", lat: "41.3", lng: "69.2" });
  });
});

describe("visitor position", () => {
  it("is coarse and rejects tampering", () => {
    const stored = parseOrigin(serializeOrigin({ lat: 41.3111234, lng: 69.2797456 }))!;
    expect(stored).toEqual({ lat: 41.311, lng: 69.28 });
    expect(distanceKm(stored, launchCity("en"))).toBeLessThan(0.1);
    for (const bad of [undefined, "", "1,2", "41.311", "41.311,69.280;x", "<script>"]) expect(parseOrigin(bad)).toBeNull();
  });
});

it("groups pins that would cover a more important one", () => {
  const size = { width: 80, height: 28 };
  const groups = groupPins([{ id: "a", x: 100, y: 100, ...size }, { id: "b", x: 140, y: 110, ...size }, { id: "c", x: 100, y: 140, ...size }]);
  expect(groups.map((g) => [g.lead.id, g.hidden.map((p) => p.id)])).toEqual([["a", ["b"]], ["c", []]]);
});

it("groups digits per language", () => {
  expect(formatNumber(1149000, "en")).toBe("1,149,000");
  expect(formatNumber(149000, "uz")).toBe("149\u00a0000");
  expect(formatDecimal(4.9, "ru")).toBe("4,9");
});

it("keeps the three languages in step", () => {
  const keys = (value: object, prefix = ""): string[] =>
    Object.entries(value).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${prefix}${k}.`) : [prefix + k]));
  expect(keys(ru).sort()).toEqual(keys(en).sort());
  expect(keys(uz).sort()).toEqual(keys(en).sort());
});

describe("cities", () => {
  const bukhara = { lat: 39.768, lng: 64.422 };
  it("uses a position only inside its own city", () => {
    const near = { lat: 39.8, lng: 64.5 };
    expect(originIn(near, bukhara)).toBe(near);
    expect(originIn(near, launchCity("en"))).toBeNull();
    expect(originIn(null, bukhara)).toBeNull();
  });
  it("finds the region by its districts", () => {
    const tashkent = { ...launchCity("en"), districts: [] };
    const region = { lat: 41.043, lng: 69.358, districts: [{ lat: 41.473, lng: 69.581 }] };
    expect(placeAt({ lat: 41.46, lng: 69.55 }, [tashkent, region])).toBe(region);
    expect(placeAt({ lat: 41.3, lng: 69.27 }, [tashkent, region])).toBe(tashkent);
    expect(placeAt({ lat: 55.75, lng: 37.61 }, [tashkent, region])).toBeUndefined();
  });
  it("draws a box around every district", () => {
    const [west, south, east, north] = boundsOf([bukhara, { lat: 39.79, lng: 64.45 }]);
    expect(west < 64.422 && south < 39.768 && east > 64.45 && north > 39.79).toBe(true);
  });
});
