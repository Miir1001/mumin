import { describe, expect, it } from "vitest";
import { formatDecimal, formatNumber } from "@/lib/format";
import { isOpenAt } from "@/lib/hours";
import { TASHKENT_CENTRE } from "@/lib/locations";
import { SAMPLE_BUSINESSES } from "@/lib/sample-data";
import { findBusinesses, normalize, type DiscoveryFilters } from "@/lib/search";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import uz from "@/messages/uz.json";
import type { DayHours } from "@/types/business";

const base: DiscoveryFilters = { query: "", category: null, district: null, openNow: false, sort: "nearest" };
const find = (changes: Partial<DiscoveryFilters>, now: number | null = null) =>
  findBusinesses(SAMPLE_BUSINESSES, { ...base, ...changes }, TASHKENT_CENTRE, now, (b) =>
    [b.name, uz.categories[b.category], ...b.services.map((s) => uz.services[s.id])].join(" "));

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

describe("search", () => {
  it("treats every Uzbek apostrophe variant alike", () => {
    expect(new Set(["Goʻzallik", "Go'zallik", "Go‘zallik", "Gozallik"].map(normalize)).size).toBe(1);
  });
  it("matches services and combines filters", () => {
    expect(find({ query: "manikyur" }).every((b) => b.category === "nails")).toBe(true);
    expect(find({ query: "manikyur", district: "mirabad" }).map((b) => b.name)).toEqual(["Nafis Nails"]);
    expect(find({ query: "zzz" })).toEqual([]);
  });
  it("does not lift sponsored listings when sorting by rating", () => {
    const ratings = find({ sort: "rating" }).map((b) => b.rating);
    expect(ratings).toEqual([...ratings].sort((a, b) => b - a));
  });
});

it("groups digits per language", () => {
  expect(formatNumber(1149000, "en")).toBe("1,149,000");
  expect(formatNumber(149000, "uz")).toBe("149\u00a0000");
  expect(formatNumber(0, "ru")).toBe("0");
  expect(formatDecimal(4.9, "ru")).toBe("4,9");
});

it("keeps the three languages in step", () => {
  const keys = (value: object, prefix = ""): string[] =>
    Object.entries(value).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${prefix}${k}.`) : [prefix + k]));
  expect(keys(ru)).toEqual(keys(en));
  expect(keys(uz)).toEqual(keys(en));
});
