import { describe, expect, it } from "vitest";
import { RECEIPT_WIDTH } from "@/lib/receipt";
import { shiftReportText, shiftSummary } from "@/lib/shift-report";

const base = {
  header: ["SEBLAK JAGOAN", "Jagoan Gogorante"],
  outlet: "Jagoan Gogorante",
  openedBy: "Kasir 1",
  openedAt: new Date("2026-12-13T03:08:00Z"),
  closedAt: new Date("2026-12-13T15:03:00Z"),
  openingCash: 100000,
  countedCash: 1250000,
  sales: [
    // Tunai 50.000 untuk tagihan 30.000: kembalian 20.000, jadi tunai masuk 30.000.
    { total: 30000, discount: 0, payments: [{ method: "Tunai", amount: 50000 }], user: { name: "Kasir 1" } },
    { total: 1200000, discount: 0, payments: [{ method: "Tunai", amount: 1150000 }, { method: "QRIS", amount: 50000 }], user: { name: "Kasir 2" } },
    { total: 75000, discount: 5000, payments: [{ method: "Nontunai (EDC)", amount: 75000 }], user: { name: "Kasir 1" } },
  ],
  voided: { count: 1, total: 20000 },
  held: { count: 0, total: 0 },
};

describe("shift report", () => {
  it("sums payments per method with change taken out of cash", () => {
    const s = shiftSummary(base);
    expect(s.methods).toMatchObject({ Tunai: 1180000, QRIS: 50000, "Nontunai (EDC)": 75000, Transfer: 0, Komplimen: 0 });
    expect(s.total).toBe(1305000);
    expect(s.cash).toBe(1180000);
    expect(s.nonCash).toBe(125000);
    expect(s.expected).toBe(1280000);
    expect(s.difference).toBe(-30000);
    expect(s.discount).toBe(5000);
  });
  it("prints a 32-column closing report", () => {
    const text = shiftReportText(base);
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
    expect(text).toContain("LAPORAN TUTUP KASIR");
    expect(text).toContain("Waktu Buka  : 13 Des 2026, 10:08");
    expect(text).toContain("Waktu Tutup : 13 Des 2026, 22:03");
    expect(text).toMatch(/QRIS\s+50\.000/);
    expect(text).toMatch(/Nontunai \(EDC\)\s+75\.000/);
    expect(text).toMatch(/Selisih\s+-30\.000/);
    expect(text).toMatch(/Transaksi Dibatalkan\s+1/);
  });
  it("marks an open shift as a temporary report", () => {
    expect(shiftReportText({ ...base, closedAt: null, countedCash: null })).toContain("LAPORAN SEMENTARA");
  });
});
