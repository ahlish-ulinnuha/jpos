import { describe, expect, it } from "vitest";
import { bucketOf, change, dashboardPeriod, monthProjection, summarize } from "@/lib/dashboard";

describe("dashboard period", () => {
  it("builds day, week (Mon-Sun) and month periods with the previous one", () => {
    const d = dashboardPeriod("hari", "2026-12-16");
    expect([d.from, d.to, d.prevFrom, d.prevTo, d.labels.length]).toEqual(["2026-12-16", "2026-12-16", "2026-12-15", "2026-12-15", 24]);
    const w = dashboardPeriod("minggu", "2026-12-16");
    expect([w.from, w.to, w.prevFrom, w.prevTo, w.labels[0]]).toEqual(["2026-12-14", "2026-12-20", "2026-12-07", "2026-12-13", "Sen 14"]);
    const m = dashboardPeriod("bulan", "2026-03-10");
    expect([m.from, m.to, m.prevFrom, m.prevTo, m.labels.length, m.nextAnchor]).toEqual(["2026-03-01", "2026-03-31", "2026-02-01", "2026-02-28", 31, "2026-04-01"]);
  });
  it("buckets by Jakarta hour or by day since the start of the period", () => {
    expect(bucketOf("hari", "2026-12-16", new Date("2026-12-16T05:30:00Z"))).toBe(12);
    expect(bucketOf("bulan", "2026-12-01", new Date("2026-12-02T18:00:00Z"))).toBe(2);
  });
  it("computes change and month projection", () => {
    expect(change(120, 100)).toBe(20);
    expect(change(5, 0)).toBeNull();
    expect(monthProjection(1_000_000, "2026-12-10")).toBe(3_100_000);
  });
  it("summarizes sales into series and bars", () => {
    const r = summarize(
      [
        { total: 30000, orderType: "Dine In", paidAt: new Date("2026-12-16T05:00:00Z"), cashier: "K1", outlet: "A", payments: [{ method: "Tunai", amount: 50000 }], items: [{ productId: "p", name: "Kerupuk", qty: 3, price: 10000, category: "Kerupuk" }] },
        { total: 10000, orderType: "Bungkus", paidAt: new Date("2026-12-16T05:20:00Z"), cashier: "K1", outlet: "A", payments: [{ method: "QRIS", amount: 10000 }], items: [{ productId: "p", name: "Kerupuk", qty: 1, price: 10000, category: "Kerupuk" }] },
      ],
      dashboardPeriod("hari", "2026-12-16"),
    );
    expect([r.revenue, r.count, r.itemsSold, r.perSale, r.series[12]]).toEqual([40000, 2, 4, 20000, 40000]);
    expect(r.byMethod).toEqual([{ label: "Tunai", value: 30000 }, { label: "QRIS", value: 10000 }]);
    expect(r.topProducts).toEqual([{ label: "Kerupuk", value: 4 }]);
  });
});
