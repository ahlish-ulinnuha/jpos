import { jakartaHour, todayJakarta } from "./dates";
import { netPayments } from "./report";

export type PeriodKind = "hari" | "minggu" | "bulan";

export const PERIOD_LABEL: Record<PeriodKind, string> = { hari: "Harian", minggu: "Mingguan", bulan: "Bulan" };

/** Tanggal YYYY-MM-DD digeser sekian hari (dihitung di UTC agar tidak terpengaruh zona waktu). */
export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);
}

function monthStart(day: string): string {
  return `${day.slice(0, 7)}-01`;
}

function monthEnd(day: string): string {
  const d = new Date(`${monthStart(day)}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + 1, 0);
  return d.toISOString().slice(0, 10);
}

export type Period = {
  kind: PeriodKind;
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  /** Tanggal untuk tombol sebelum/sesudah. */
  prevAnchor: string;
  nextAnchor: string;
  /** Label sumbu X grafik, satu per titik. */
  labels: string[];
};

const DAY_SHORT = ["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"];

/** Periode harian, mingguan (Senin s/d Minggu) atau bulanan yang memuat tanggal `anchor`, beserta periode sebelumnya. */
export function dashboardPeriod(kind: PeriodKind, anchor: string): Period {
  if (kind === "hari") {
    const prev = addDays(anchor, -1);
    return {
      kind,
      from: anchor,
      to: anchor,
      prevFrom: prev,
      prevTo: prev,
      prevAnchor: prev,
      nextAnchor: addDays(anchor, 1),
      labels: Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, "0")}:00`),
    };
  }
  if (kind === "minggu") {
    const dow = (new Date(`${anchor}T00:00:00Z`).getUTCDay() + 6) % 7; // 0 = Senin
    const from = addDays(anchor, -dow);
    return {
      kind,
      from,
      to: addDays(from, 6),
      prevFrom: addDays(from, -7),
      prevTo: addDays(from, -1),
      prevAnchor: addDays(from, -7),
      nextAnchor: addDays(from, 7),
      labels: DAY_SHORT.map((d, i) => `${d} ${Number(addDays(from, i).slice(8))}`),
    };
  }
  const from = monthStart(anchor);
  const to = monthEnd(anchor);
  const prevTo = addDays(from, -1);
  return {
    kind,
    from,
    to,
    prevFrom: monthStart(prevTo),
    prevTo,
    prevAnchor: monthStart(prevTo),
    nextAnchor: addDays(to, 1),
    labels: Array.from({ length: daysBetween(from, to) + 1 }, (_, i) => String(i + 1)),
  };
}

/** Indeks titik grafik untuk waktu `d`: jam (harian) atau hari ke-n sejak awal periode. */
export function bucketOf(kind: PeriodKind, periodFrom: string, d: Date): number {
  if (kind === "hari") return jakartaHour(d);
  return daysBetween(periodFrom, todayJakarta(d));
}

/** Persen perubahan dari periode sebelumnya; null bila sebelumnya 0. */
export function change(now: number, before: number): number | null {
  if (!before) return null;
  return ((now - before) / before) * 100;
}

/**
 * Proyeksi penjualan sebulan dari akumulasi sejak awal bulan sampai `upTo` (rata-rata harian x jumlah hari).
 * null bila `upTo` di luar bulan itu.
 */
export function monthProjection(accumulated: number, upTo: string): number {
  const elapsed = daysBetween(monthStart(upTo), upTo) + 1;
  const days = daysBetween(monthStart(upTo), monthEnd(upTo)) + 1;
  return Math.round((accumulated / elapsed) * days);
}

export { monthStart, monthEnd };

export type DashSale = {
  total: number;
  orderType: string;
  paidAt: Date;
  cashier: string;
  outlet: string;
  payments: { method: string; amount: number }[];
  items: { productId: string; name: string; qty: number; price: number; category: string }[];
};

export type Bar = { label: string; value: number; sub?: string };

const bars = (m: Map<string, number>, limit = 99): Bar[] =>
  [...m.entries()]
    .map(([label, value]) => ({ label, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, limit);

function add(m: Map<string, number>, k: string, v: number) {
  m.set(k, (m.get(k) ?? 0) + v);
}

/** Ringkasan dashboard untuk penjualan lunas dalam satu periode. */
export function summarize(sales: DashSale[], period: Pick<Period, "kind" | "from" | "labels">) {
  const series = period.labels.map(() => 0);
  const method = new Map<string, number>();
  const type = new Map<string, number>();
  const category = new Map<string, number>();
  const cashier = new Map<string, number>();
  const outlet = new Map<string, number>();
  const product = new Map<string, { name: string; qty: number }>();
  let revenue = 0;
  let itemsSold = 0;
  for (const s of sales) {
    revenue += s.total;
    const b = bucketOf(period.kind, period.from, s.paidAt);
    if (b >= 0 && b < series.length) series[b] += s.total;
    for (const [m, v] of Object.entries(netPayments(s))) add(method, m, v);
    add(type, s.orderType, s.total);
    add(cashier, s.cashier, s.total);
    add(outlet, s.outlet, s.total);
    for (const i of s.items) {
      itemsSold += i.qty;
      add(category, i.category, i.qty * i.price);
      const p = product.get(i.productId) ?? { name: i.name, qty: 0 };
      p.qty += i.qty;
      product.set(i.productId, p);
    }
  }
  const count = sales.length;
  return {
    revenue,
    count,
    itemsSold,
    perSale: count ? revenue / count : 0,
    itemsPerSale: count ? itemsSold / count : 0,
    series,
    byMethod: bars(method),
    byType: bars(type),
    byCategory: bars(category, 5),
    byCashier: bars(cashier, 5),
    byOutlet: bars(outlet, 5),
    topProducts: [...product.values()]
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 5)
      .map((p) => ({ label: p.name, value: p.qty })),
  };
}
