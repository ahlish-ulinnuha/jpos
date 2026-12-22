/** Laporan Penjualan Produk (gaya majoo): ringkasan per produk, grafik produk teratas, dan refund (transaksi batal). */
import { addDays } from "./dashboard";

export type Grouping = "hari" | "minggu" | "bulan";
export type Metric = "penjualan" | "jumlah";
export const GROUPING_LABEL: Record<Grouping, string> = { hari: "Hari", minggu: "Minggu", bulan: "Bulan" };
export const METRIC_LABEL: Record<Metric, string> = { penjualan: "Penjualan", jumlah: "Jumlah" };

export type ProductLine = {
  productId: string;
  name: string;
  sku: string | null;
  category: string;
  qty: number;
  price: number;
  /** Harga modal produk; null = belum diisi. */
  cost: number | null;
  /** Tanggal transaksi di Jakarta, YYYY-MM-DD. */
  day: string;
  /** Baris dari transaksi yang dibatalkan (dihitung sebagai refund). */
  refund: boolean;
};

export type ProductRow = {
  productId: string;
  name: string;
  sku: string | null;
  category: string;
  qty: number;
  sales: number;
  refundQty: number;
  refund: number;
  /** Laba kotor (penjualan - modal); null bila harga modal belum diisi. */
  profit: number | null;
};

const monday = (day: string) => {
  const dow = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Senin
  return addDays(day, -dow);
};

/** Label sumbu untuk tiap kelompok tanggal dari `from` sampai `to`. */
export function buckets(g: Grouping, from: string, to: string): { key: string; label: string }[] {
  const months = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
  const dayLabel = (d: string) => `${Number(d.slice(8))} ${months[Number(d.slice(5, 7)) - 1]}`;
  const out: { key: string; label: string }[] = [];
  if (g === "bulan") {
    for (let m = from.slice(0, 7); m <= to.slice(0, 7); ) {
      out.push({ key: m, label: `${months[Number(m.slice(5)) - 1]} ${m.slice(2, 4)}` });
      const [y, mm] = m.split("-").map(Number);
      m = mm === 12 ? `${y + 1}-01` : `${y}-${String(mm + 1).padStart(2, "0")}`;
    }
    return out;
  }
  const step = g === "minggu" ? 7 : 1;
  for (let d = g === "minggu" ? monday(from) : from; d <= to && out.length < 400; d = addDays(d, step)) out.push({ key: d, label: dayLabel(d) });
  return out;
}

export const bucketKey = (g: Grouping, day: string) => (g === "bulan" ? day.slice(0, 7) : g === "minggu" ? monday(day) : day);

export function buildProductReport(lines: ProductLine[], opts: { grouping: Grouping; metric: Metric; from: string; to: string; top?: number }) {
  const map = new Map<string, ProductRow & { costKnown: boolean; cost: number }>();
  for (const l of lines) {
    const r =
      map.get(l.productId) ??
      ({ productId: l.productId, name: l.name, sku: l.sku, category: l.category, qty: 0, sales: 0, refundQty: 0, refund: 0, profit: null, costKnown: true, cost: 0 } as ProductRow & {
        costKnown: boolean;
        cost: number;
      });
    if (l.refund) {
      r.refundQty += l.qty;
      r.refund += l.qty * l.price;
    } else {
      r.qty += l.qty;
      r.sales += l.qty * l.price;
      if (l.cost == null) r.costKnown = false;
      else r.cost += l.qty * l.cost;
    }
    map.set(l.productId, r);
  }
  const rows: ProductRow[] = [...map.values()]
    .map(({ costKnown, cost, ...r }) => ({ ...r, profit: costKnown && r.qty > 0 ? r.sales - cost : null }))
    .sort((a, b) => b.sales - a.sales || b.qty - a.qty || a.name.localeCompare(b.name));

  // Grafik: produk teratas menurut ukuran yang dipilih, per kelompok tanggal.
  const value = (r: ProductRow) => (opts.metric === "jumlah" ? r.qty : r.sales);
  const top = [...rows].filter((r) => r.qty > 0).sort((a, b) => value(b) - value(a)).slice(0, opts.top ?? 5);
  const axis = buckets(opts.grouping, opts.from, opts.to);
  const index = new Map(axis.map((b, i) => [b.key, i]));
  const series = top.map((r) => ({ productId: r.productId, name: r.name, values: axis.map(() => 0) }));
  const byId = new Map(series.map((s) => [s.productId, s]));
  for (const l of lines) {
    const s = !l.refund && byId.get(l.productId);
    const i = index.get(bucketKey(opts.grouping, l.day));
    if (s && i !== undefined) s.values[i] += opts.metric === "jumlah" ? l.qty : l.qty * l.price;
  }

  const sum = (f: (r: ProductRow) => number) => rows.reduce((a, r) => a + f(r), 0);
  const withProfit = rows.filter((r) => r.profit !== null);
  return {
    rows,
    totals: {
      sales: sum((r) => r.sales),
      qty: sum((r) => r.qty),
      refund: sum((r) => r.refund),
      refundQty: sum((r) => r.refundQty),
      profit: withProfit.reduce((a, r) => a + (r.profit ?? 0), 0),
      /** Porsi penjualan yang harga modalnya diketahui (0..1). */
      profitCoverage: sum((r) => r.sales) ? withProfit.reduce((a, r) => a + r.sales, 0) / sum((r) => r.sales) : 0,
    },
    chart: { labels: axis.map((b) => b.label), series },
  };
}
