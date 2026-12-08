import { describe, expect, it } from "vitest";
import { quickCash, summarize, validatePayments } from "@/lib/payment";

describe("payment", () => {
  it("computes change from cash only", () => {
    expect(summarize(12000, [{ method: "Tunai", amount: 15000 }])).toMatchObject({ remaining: 0, change: 3000, overNonCash: 0 });
  });
  it("supports split payment", () => {
    const p = [
      { method: "QRIS" as const, amount: 5000 },
      { method: "Tunai" as const, amount: 10000 },
    ];
    expect(summarize(12000, p)).toMatchObject({ remaining: 0, change: 3000 });
    expect(validatePayments(12000, p)).toBeNull();
  });
  it("rejects underpayment and non-cash overpayment", () => {
    expect(validatePayments(12000, [{ method: "Tunai", amount: 10000 }])).toBe("Pembayaran belum lunas");
    expect(validatePayments(12000, [{ method: "QRIS", amount: 15000 }])).toMatch(/nontunai/);
    expect(validatePayments(12000, [{ method: "Tunai", amount: -5 }])).toMatch(/tidak valid/);
  });
  it("suggests exact cash then rounded notes", () => {
    expect(quickCash(12000)).toEqual([12000, 15000, 20000, 50000, 100000]);
    expect(quickCash(0)).toEqual([]);
  });
});
