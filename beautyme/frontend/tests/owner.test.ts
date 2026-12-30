import { describe, expect, it } from "vitest";
import { planFeatures, yearlySaving } from "@/lib/plans";
import { niceMax, share } from "@/lib/scale";
import en from "@/messages/en.json";
import ru from "@/messages/ru.json";
import uz from "@/messages/uz.json";
import { addDays, dayOf, formatDate, formatPhone, weekdayOf } from "@/lib/format";
import { isOpenAt } from "@/lib/hours";
import { homeFor, loginFor, safeNext } from "@/lib/safe-next";
import { fromWeek, toOwnerDay, toWeek } from "@/lib/week-form";

const keys = (value: object, path = ""): string[] => Object.entries(value).flatMap(([key, item]) => (
  typeof item === "object" ? keys(item, `${path}${key}.`) : [`${path}${key}`]));

describe("owner tools", () => {
  it("has every text in every language", () => {
    expect(keys(ru).sort()).toEqual(keys(en).sort());
    expect(keys(uz).sort()).toEqual(keys(en).sort());
  });

  it("only returns to pages of this site after login", () => {
    for (const good of ["/business/onboarding/12", "/admin/owners", "/booking?business=lola&time=2026-12-30T10%3A00%3A00%2B05%3A00"]) {
      expect(safeNext(good)).toBe(good);
    }
    for (const bad of [undefined, "https://evil.uz", "//evil.uz", "/business/../\\evil.uz", "/\\evil.uz", "/a//evil.uz", ["/business/a"]]) {
      expect(safeNext(bad)).toBe("");
    }
  });

  it("sends each role to a page it may use", () => {
    expect(homeFor("SUPER_ADMIN", "/business/dashboard")).toBe("/admin");
    expect(homeFor("SUPER_ADMIN", "/admin/owners")).toBe("/admin/owners");
    expect(homeFor("BUSINESS_OWNER", "/admin")).toBe("/business/dashboard");
    expect(homeFor("BUSINESS_OWNER", "/business/settings")).toBe("/business/settings");
    expect(homeFor("BUSINESS_OWNER", "/favorites")).toBe("/favorites");
    expect(homeFor("CUSTOMER", "")).toBe("/account");
    expect(homeFor("CUSTOMER", "/business/appointments?status=PENDING")).toBe("/account");
    expect(homeFor("CUSTOMER", "/business/lola-beauty")).toBe("/business/lola-beauty");
    expect(homeFor("CUSTOMER", "/admin")).toBe("/account");
    expect(loginFor("/admin/owners?page=2")).toBe("/admin/login");
    expect(loginFor("/administrators")).toBe("/login");
    expect(loginFor("/account")).toBe("/login");
  });

  it("counts calendar days in Tashkent", () => {
    expect(dayOf("2026-12-28T20:30:00Z")).toBe("2026-12-29");
    expect(weekdayOf("2026-12-28")).toBe(0);
    expect(addDays("2026-12-28", 6)).toBe("2027-01-03");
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

describe("plans and charts", () => {
  const free = { placements: [], max_photos: 10, advanced_analytics: false, insights: false, offers: false, manager_accounts: 0, priority_support: false };
  it("lists only what a plan adds to the smaller one", () => {
    const pro = { ...free, placements: ["FEATURED" as const], max_photos: 30, offers: true };
    expect(planFeatures(free).map((f) => f.key)).toEqual(["listing", "visibility", "services", "photos"]);
    expect(planFeatures(pro, free).map((f) => f.key)).toEqual(["placement_FEATURED", "photos", "offers"]);
    expect(planFeatures({ ...pro, manager_accounts: 3 }, pro)).toEqual([{ key: "managers", count: 3 }]);
  });
  it("never promises a saving that is not there", () => {
    expect(yearlySaving({ monthly_price: 149_000, yearly_price: 1_490_000 })).toBe(16);
    expect(yearlySaving({ monthly_price: 100, yearly_price: 1300 })).toBe(0);
    expect(yearlySaving({ monthly_price: 0, yearly_price: 0 })).toBe(0);
  });
  it("covers every value with a round axis whose half is whole", () => {
    for (const value of [0, 1, 3, 7, 13, 99, 101, 1_490_000]) {
      const top = niceMax(value);
      expect(top).toBeGreaterThanOrEqual(value);
      expect(top % 2).toBe(0);
    }
  });
  it("does not turn an unknown share into zero", () => {
    expect(share(0, 0)).toBeNull();
    expect(share(1, 8)).toBe(12.5);
  });
});
