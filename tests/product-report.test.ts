import { describe, expect, it } from "vitest";
import { buckets, buildProductReport, type ProductLine } from "@/lib/product-report";

const line = (o: Partial<ProductLine>): ProductLine => ({
  productId: "a", name: "Cuanki", sku: "KRP1", category: "Kerupuk", qty: 1, price: 1000, cost: 400, day: "2026-12-21", refund: false, ...o,
});

describe("laporan penjualan produk", () => {
  it("jumlah, penjualan, refund, dan laba kotor per produk", () => {
    const r = buildProductReport(
      [
        line({ qty: 3 }),
        line({ qty: 2, day: "2026-12-22" }),
        line({ qty: 1, refund: true }),
        line({ productId: "b", name: "Jamur", sku: "SY4", qty: 2, price: 2500, cost: null }),
      ],
      { grouping: "hari", metric: "penjualan", from: "2026-12-21", to: "2026-12-22" },
    );
    expect(r.rows.map((x) => [x.name, x.qty, x.sales, x.refundQty, x.refund, x.profit])).toEqual([
      ["Cuanki", 5, 5000, 1, 1000, 3000],
      ["Jamur", 2, 5000, 0, 0, null],
    ]);
    expect(r.totals).toMatchObject({ sales: 10000, qty: 7, refund: 1000, refundQty: 1, profit: 3000, profitCoverage: 0.5 });
    expect(r.chart.labels).toEqual(["21 Des", "22 Des"]);
    expect(r.chart.series.find((s) => s.name === "Cuanki")?.values).toEqual([3000, 2000]);
  });
  it("grafik jumlah hanya produk teratas", () => {
    const lines = Array.from({ length: 7 }, (_, i) => line({ productId: `p${i}`, name: `P${i}`, qty: i + 1 }));
    const r = buildProductReport(lines, { grouping: "hari", metric: "jumlah", from: "2026-12-21", to: "2026-12-21", top: 5 });
    expect(r.chart.series.map((s) => s.name)).toEqual(["P6", "P5", "P4", "P3", "P2"]);
    expect(r.chart.series[0].values).toEqual([7]);
  });
  it("kelompok minggu (mulai Senin) dan bulan", () => {
    expect(buckets("minggu", "2026-12-16", "2026-12-22").map((b) => b.key)).toEqual(["2026-12-14", "2026-12-21"]);
    expect(buckets("bulan", "2026-11-20", "2027-01-05").map((b) => b.label)).toEqual(["Nov 26", "Des 26", "Jan 27"]);
  });
});
