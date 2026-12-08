import { describe, expect, it } from "vitest";
import { isDateString, jakartaRange, todayJakarta } from "@/lib/dates";
import { buildReport, cashIn, netPayments, shiftCash, toCsv } from "@/lib/report";

const at = (h: number) => new Date(`2026-12-08T${String(h).padStart(2, "0")}:15:00+07:00`);
const s1 = {
  total: 12000,
  orderType: "Makan di Tempat",
  createdAt: at(19),
  paidAt: at(19),
  items: [
    { productId: "a", name: "Bakso Jumbo", price: 5000, qty: 2, cost: 3000 },
    { productId: "b", name: "air mineral", price: 2000, qty: 1, cost: null },
  ],
  payments: [{ method: "Tunai", amount: 20000 }],
};
const s2 = {
  total: 10000,
  orderType: "GoFood",
  createdAt: at(12),
  paidAt: at(12),
  items: [{ productId: "a", name: "Bakso Jumbo", price: 5000, qty: 2, cost: 3000 }],
  payments: [
    { method: "QRIS", amount: 4000 },
    { method: "Tunai", amount: 10000 },
  ],
};

describe("cash", () => {
  it("subtracts change from cash", () => {
    expect(cashIn(s1)).toBe(12000);
    expect(cashIn(s2)).toBe(6000);
    expect(netPayments(s2)).toEqual({ QRIS: 4000, Tunai: 6000 });
  });
  it("computes expected drawer and difference", () => {
    expect(shiftCash(100000, [s1, s2], 117000)).toEqual({ cashSales: 18000, expected: 118000, difference: -1000 });
    expect(shiftCash(0, [], null).difference).toBeNull();
  });
});

describe("buildReport", () => {
  it("aggregates revenue, methods, hours, products and profit", () => {
    const r = buildReport([s1, s2]);
    expect(r).toMatchObject({ revenue: 22000, count: 2, average: 11000, itemsSold: 5, grossProfit: 8000 });
    expect(r.byMethod).toEqual({ Tunai: 18000, QRIS: 4000 });
    expect(r.byHour[19]).toBe(1);
    expect(r.byHour[12]).toBe(1);
    expect(r.topProducts[0]).toEqual({ name: "Bakso Jumbo", qty: 4, total: 20000 });
    expect(r.costCoverage).toBeCloseTo(20000 / 22000);
  });
});

describe("dates & csv", () => {
  it("builds Jakarta day ranges", () => {
    const r = jakartaRange("2026-12-08", "2026-12-08");
    expect(r.gte.toISOString()).toBe("2026-12-07T17:00:00.000Z");
    expect(r.lt.toISOString()).toBe("2026-12-08T17:00:00.000Z");
    expect(todayJakarta(new Date("2026-12-08T18:00:00Z"))).toBe("2026-12-09");
    expect(isDateString("2026-12-08")).toBe(true);
    expect(isDateString("08/12/2026")).toBe(false);
  });
  it("escapes csv cells", () => {
    expect(toCsv([["a", 'b "c"', "d,e", null]])).toBe('a,"b ""c""","d,e",\n');
  });
});
