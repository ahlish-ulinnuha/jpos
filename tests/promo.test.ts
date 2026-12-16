import { describe, expect, it } from "vitest";
import { bestAutoPromo, evaluatePromo, promoInTime, type PromoRule } from "@/lib/promo";

const base: PromoRule = {
  id: "p1", name: "Promo", description: null, activation: "AUTO", outletIds: [], startDate: "2026-12-01", endDate: "2027-03-31",
  startTime: "00:00", endTime: "23:59", days: [1, 2, 3, 4, 5, 6, 7], kind: "AMOUNT", value: 2000, maxDiscount: null, multiple: false,
  basis: "MIN_QTY", minValue: 1, productIds: ["kopi", "latte"], mode: "ANY", bonusProductId: null, bonusQty: 1,
};
// Rabu 16 Des 2026 19:00 WIB
const now = new Date("2026-12-16T12:00:00Z");
const lines = [
  { productId: "kopi", price: 15000, qty: 2 },
  { productId: "latte", price: 20000, qty: 1 },
  { productId: "kerupuk", price: 5000, qty: 3 },
];

describe("promo", () => {
  it("checks outlet, dates, day and hours", () => {
    expect(promoInTime(base, "o1", now)).toBeNull();
    expect(promoInTime({ ...base, outletIds: ["o2"] }, "o1", now)).toMatch(/outlet/);
    expect(promoInTime({ ...base, endDate: "2026-12-15" }, "o1", now)).toMatch(/berakhir/);
    expect(promoInTime({ ...base, days: [1, 2] }, "o1", now)).toMatch(/Rabu/);
    expect(promoInTime({ ...base, startTime: "10:00", endTime: "15:00" }, "o1", now)).toMatch(/jam/);
  });
  it("gives Rp and % discounts, with multiples", () => {
    expect(evaluatePromo(base, lines, "o1", now)).toEqual({ ok: true, discount: 2000, bonusQty: 0, times: 1 });
    expect(evaluatePromo({ ...base, multiple: true }, lines, "o1", now)).toMatchObject({ discount: 6000, times: 3 });
    expect(evaluatePromo({ ...base, kind: "PERCENT", value: 10 }, lines, "o1", now)).toMatchObject({ discount: 5000 });
    expect(evaluatePromo({ ...base, kind: "PERCENT", value: 10, maxDiscount: 3000 }, lines, "o1", now)).toMatchObject({ discount: 3000 });
    expect(evaluatePromo({ ...base, productIds: [], kind: "PERCENT", value: 10 }, lines, "o1", now)).toMatchObject({ discount: 6500 });
  });
  it("checks min purchase and min qty", () => {
    expect(evaluatePromo({ ...base, basis: "MIN_PURCHASE", minValue: 60000 }, lines, "o1", now)).toMatchObject({ ok: false });
    expect(evaluatePromo({ ...base, basis: "MIN_PURCHASE", minValue: 25000, multiple: true }, lines, "o1", now)).toMatchObject({ discount: 4000, times: 2 });
    expect(evaluatePromo({ ...base, minValue: 4 }, lines, "o1", now)).toMatchObject({ ok: false });
    expect(evaluatePromo(base, [{ productId: "kerupuk", price: 5000, qty: 1 }], "o1", now)).toMatchObject({ ok: false });
  });
  it("bundling needs every product, counted in sets", () => {
    const b = { ...base, mode: "ALL" as const, multiple: true };
    expect(evaluatePromo(b, lines, "o1", now)).toMatchObject({ discount: 2000, times: 1 });
    expect(evaluatePromo(b, lines.slice(0, 1), "o1", now)).toMatchObject({ ok: false });
  });
  it("bonus product and strike price", () => {
    expect(evaluatePromo({ ...base, kind: "BONUS", bonusProductId: "kerupuk", bonusQty: 1, multiple: true, minValue: 2 }, lines, "o1", now)).toEqual({ ok: true, discount: 0, bonusQty: 1, times: 1 });
    expect(evaluatePromo({ ...base, kind: "PRICE", value: 12000 }, lines, "o1", now)).toMatchObject({ discount: 6000 + 8000 });
  });
  it("picks the best automatic promo, skipping manual ones", () => {
    const a = { ...base, id: "a" };
    const b = { ...base, id: "b", kind: "PERCENT" as const, value: 10 };
    const m = { ...base, id: "m", value: 50000, activation: "MANUAL" as const };
    expect(bestAutoPromo([a, b, m], lines, "o1", () => 0, now)?.promo.id).toBe("b");
  });
});

describe("promo form", () => {
  it("validates and normalizes the form", async () => {
    const { parsePromoForm } = await import("@/lib/promo-form");
    const f = (o: Record<string, string | string[]>) => {
      const d = new FormData();
      for (const [k, v] of Object.entries(o)) for (const x of [v].flat()) d.append(k, x);
      return d;
    };
    const ok = parsePromoForm(f({ name: "Promo", kind: "AMOUNT", value: "2000", startDate: "2026-12-16", startTime: "00:00", endTime: "23:59", days: ["1", "2"], basis: "MIN_QTY", minValue: "1", productIds: ["a", "b"], mode: "ALL", active: "on", multiple: "on" }));
    expect(ok.ok && ok.data).toMatchObject({ value: 2000, days: [1, 2], mode: "ALL", multiple: true, active: true, activation: "AUTO", outletIds: [] });
    expect(parsePromoForm(f({ name: "Promo", kind: "AMOUNT", value: "2000", startDate: "2026-12-16", days: "1" })).ok).toBe(false);
    expect(parsePromoForm(f({ name: "P", kind: "PERCENT", value: "150", startDate: "2026-12-16", days: "1", productIds: "a" })).ok).toBe(false);
    expect(parsePromoForm(f({ name: "P", kind: "BONUS", startDate: "2026-12-16", days: "1", productIds: "a" })).ok).toBe(false);
  });
});
