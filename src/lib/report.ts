import { jakartaHour } from "./dates";

export type ReportSale = {
  total: number;
  orderType: string;
  createdAt: Date;
  paidAt: Date | null;
  items: { productId: string; name: string; price: number; qty: number; cost: number | null }[];
  payments: { method: string; amount: number }[];
};

/** Uang tunai yang benar-benar masuk laci: pembayaran tunai dikurangi kembalian. */
export function cashIn(sale: Pick<ReportSale, "total" | "payments">): number {
  const paid = sale.payments.reduce((a, p) => a + p.amount, 0);
  const cash = sale.payments.filter((p) => p.method === "Tunai").reduce((a, p) => a + p.amount, 0);
  return cash - Math.max(0, paid - sale.total);
}

/** Nominal per metode setelah kembalian, sehingga jumlahnya sama dengan total penjualan. */
export function netPayments(sale: Pick<ReportSale, "total" | "payments">): Record<string, number> {
  const out: Record<string, number> = {};
  for (const p of sale.payments) out[p.method] = (out[p.method] ?? 0) + p.amount;
  if (out.Tunai !== undefined) out.Tunai = cashIn(sale);
  return out;
}

export function buildReport(sales: ReportSale[]) {
  const revenue = sales.reduce((a, s) => a + s.total, 0);
  const count = sales.length;
  const byMethod: Record<string, number> = {};
  const byType: Record<string, { count: number; total: number }> = {};
  const byHour = Array.from({ length: 24 }, () => 0);
  const products = new Map<string, { name: string; qty: number; total: number }>();
  let itemsSold = 0;
  let costedRevenue = 0;
  let cost = 0;
  for (const s of sales) {
    for (const [m, v] of Object.entries(netPayments(s))) byMethod[m] = (byMethod[m] ?? 0) + v;
    const t = (byType[s.orderType] ??= { count: 0, total: 0 });
    t.count++;
    t.total += s.total;
    byHour[jakartaHour(s.paidAt ?? s.createdAt)]++;
    for (const i of s.items) {
      itemsSold += i.qty;
      const p = products.get(i.productId) ?? { name: i.name, qty: 0, total: 0 };
      p.qty += i.qty;
      p.total += i.qty * i.price;
      products.set(i.productId, p);
      if (i.cost !== null) {
        costedRevenue += i.qty * i.price;
        cost += i.qty * i.cost;
      }
    }
  }
  return {
    revenue,
    count,
    average: count ? Math.round(revenue / count) : 0,
    itemsSold,
    /** Laba kotor hanya dari item yang punya harga modal. */
    grossProfit: costedRevenue - cost,
    costCoverage: revenue ? costedRevenue / revenue : 0,
    byMethod,
    byType,
    byHour,
    topProducts: [...products.values()].sort((a, b) => b.qty - a.qty || b.total - a.total),
  };
}

/** Ringkasan laci kasir untuk satu shift. */
export function shiftCash(openingCash: number, sales: Pick<ReportSale, "total" | "payments">[], counted?: number | null) {
  const cashSales = sales.reduce((a, s) => a + cashIn(s), 0);
  const expected = openingCash + cashSales;
  return { cashSales, expected, difference: counted == null ? null : counted - expected };
}

/** Rekap per kasir dalam satu shift: jumlah transaksi, total penjualan, dan uang tunai yang masuk laci. */
export function byCashier<S extends Pick<ReportSale, "total" | "payments"> & { user: { name: string } }>(sales: S[]) {
  const map = new Map<string, { name: string; count: number; total: number; cash: number }>();
  for (const s of sales) {
    const row = map.get(s.user.name) ?? { name: s.user.name, count: 0, total: 0, cash: 0 };
    row.count++;
    row.total += s.total;
    row.cash += cashIn(s);
    map.set(s.user.name, row);
  }
  return [...map.values()].sort((a, b) => b.total - a.total);
}

export function toCsv(rows: (string | number | null)[][]): string {
  const cell = (v: string | number | null) => {
    const s = v == null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return rows.map((r) => r.map(cell).join(",")).join("\n") + "\n";
}
