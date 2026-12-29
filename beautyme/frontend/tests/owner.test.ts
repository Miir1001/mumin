import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import uz from "@/messages/uz.json";
import { formatDate, formatPhone } from "@/lib/format";
import { isOpenAt } from "@/lib/hours";
import { homeFor, safeNext } from "@/lib/safe-next";
import { fromWeek, toOwnerDay, toWeek } from "@/lib/week-form";

const keys = (value: object, path = ""): string[] => Object.entries(value).flatMap(([key, item]) => (
  typeof item === "object" ? keys(item, `${path}${key}.`) : [`${path}${key}`]));

describe("owner tools", () => {
  it("has every text in every language", () => {
    expect(keys(ru).sort()).toEqual(keys(en).sort());
    expect(keys(uz).sort()).toEqual(keys(en).sort());
  });

  it("only returns to owner pages after login", () => {
    expect(safeNext("/business/onboarding/12")).toBe("/business/onboarding/12");
    for (const bad of [undefined, "https://evil.uz", "//evil.uz", "/business/../\\evil.uz", "/map", ["/business/a"]]) {
      expect(safeNext(bad)).toBe("/business/dashboard");
    }
  });

  it("sends each role to its own dashboard", () => {
    expect(safeNext("/admin/owners")).toBe("/admin/owners");
    expect(safeNext("/administrator.evil")).toBe("/business/dashboard");
    expect(homeFor("SUPER_ADMIN", "/business/dashboard")).toBe("/admin");
    expect(homeFor("SUPER_ADMIN", "/admin/owners")).toBe("/admin/owners");
    expect(homeFor("BUSINESS_OWNER", "/admin")).toBe("/business/dashboard");
    expect(homeFor("BUSINESS_OWNER", "/business/settings")).toBe("/business/settings");
  });

  it("keeps a week unchanged through the form", () => {
    const week = [{ weekday: 2, opens_at: 600, closes_at: 1500, break_start: null, break_end: null }];
    expect(fromWeek(toWeek(week))).toEqual(week);
    expect(fromWeek(toWeek([]))).toHaveLength(6);
  });

  it("shows dates in Tashkent time", () => {
    expect(formatDate("2026-12-28T20:30:00Z")).toBe("29.12.2026");
    expect(formatDate("2026-12-28T20:30:00.123456Z", true)).toBe("29.12.2026 01:30");
  });

  it("reads times after midnight as the next day", () => {
    const day = { open: true, from: "18:00", to: "02:00", hasBreak: true, breakFrom: "23:30", breakTo: "00:15" };
    expect(toOwnerDay(4, day)).toEqual({ weekday: 4, opens_at: 1080, closes_at: 1560, break_start: 1410, break_end: 1455 });
    expect(toOwnerDay(0, { ...day, from: "09:00", to: "18:00", hasBreak: false }).break_start).toBeNull();
  });

  it("is closed during a break", () => {
    const week = Array(7).fill([540, 1200, 780, 840]);
    const at = (time: string) => isOpenAt(week, Date.parse(`2026-12-28T${time}:00+05:00`));
    expect([at("12:59"), at("13:00"), at("13:59"), at("14:00"), at("20:00")]).toEqual([true, false, false, true, false]);
  });

  it("groups phone numbers", () => {
    expect(formatPhone("+998901234567")).toBe("+998 90 123 45 67");
  });
});
