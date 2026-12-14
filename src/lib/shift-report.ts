import { fmtLong } from "./dates";
import { num } from "./money";
import { PAYMENT_METHODS } from "./payment";
import { center, RECEIPT_WIDTH, row, wrap } from "./receipt";
import { byCashier, cashIn, netPayments } from "./report";

export type ShiftReportInput = {
  header: string[];
  outlet: string;
  openedBy: string;
  openedAt: Date;
  closedAt: Date | null;
  openingCash: number;
  countedCash: number | null;
  note?: string | null;
  /** Transaksi lunas di shift ini. */
  sales: { total: number; discount: number; payments: { method: string; amount: number }[]; user: { name: string } }[];
  voided: { count: number; total: number };
  held: { count: number; total: number };
  printedAt?: Date;
};

const sign = (n: number) => (n > 0 ? `+${num(n)}` : n < 0 ? `-${num(-n)}` : "0");

/** Ringkasan angka laporan tutup kasir; dipakai di layar dan cetakan. */
export function shiftSummary(r: Pick<ShiftReportInput, "openingCash" | "countedCash" | "sales">) {
  const methods: Record<string, number> = Object.fromEntries(PAYMENT_METHODS.map((m) => [m, 0]));
  for (const s of r.sales) for (const [m, v] of Object.entries(netPayments(s))) methods[m] = (methods[m] ?? 0) + v;
  const cash = r.sales.reduce((a, s) => a + cashIn(s), 0);
  const total = Object.values(methods).reduce((a, v) => a + v, 0);
  const expected = r.openingCash + cash;
  return {
    methods,
    cash,
    nonCash: total - cash,
    total,
    discount: r.sales.reduce((a, s) => a + s.discount, 0),
    expected,
    difference: r.countedCash == null ? null : r.countedCash - expected,
  };
}

/** Laporan tutup kasir 32 kolom untuk printer 58mm. Shift yang masih buka dicetak sebagai laporan sementara. */
export function shiftReportText(r: ShiftReportInput): string {
  const s = shiftSummary(r);
  const eq = "=".repeat(RECEIPT_WIDTH);
  const dash = "-".repeat(RECEIPT_WIDTH);
  const kv = (k: string, v: string) => `${k.padEnd(11)} : ${v}`.slice(0, RECEIPT_WIDTH);
  const title = (t: string) => [eq, center(t), dash];
  const lines = [
    ...r.header.flatMap((h) => (h.trim() ? wrap(h).map((w) => center(w)) : [""])),
    eq,
    center(r.closedAt ? "LAPORAN TUTUP KASIR" : "LAPORAN SEMENTARA"),
    center("TRANSAKSI PENJUALAN"),
    "",
    kv("Outlet", r.outlet),
    kv("Dibuka oleh", r.openedBy),
    kv("Waktu Buka", fmtLong(r.openedAt)),
    kv(r.closedAt ? "Waktu Tutup" : "Dicetak", fmtLong(r.closedAt ?? r.printedAt ?? new Date())),
    ...title("Detail"),
    row("Modal Awal", num(r.openingCash)),
    row("Penerimaan Tunai", num(s.cash)),
    dash,
    row("Saldo Akhir (sistem)", num(s.expected)),
    ...(r.countedCash != null ? [row("Uang Dihitung", num(r.countedCash)), row("Selisih", sign(s.difference ?? 0))] : []),
    ...title("Penerimaan per Metode"),
    ...Object.entries(s.methods).map(([m, v]) => row(m, num(v))),
    dash,
    row("Total Penerimaan", num(s.total)),
    row("  Tunai", num(s.cash)),
    row("  Nontunai", num(s.nonCash)),
    ...title("Rincian Transaksi"),
    row("Transaksi Selesai", num(r.sales.length)),
    row("Transaksi Dibatalkan", num(r.voided.count)),
    row("Dibatalkan (Rp)", num(r.voided.total)),
    row("Belum Terbayar", num(r.held.count)),
    row("Belum Terbayar (Rp)", num(r.held.total)),
    row("Diskon", num(s.discount)),
  ];
  const cashiers = byCashier(r.sales);
  if (cashiers.length) {
    lines.push(...title("Rincian per Kasir"));
    for (const c of cashiers) lines.push(row(c.name, `${c.count} trx`), row("  Penjualan", num(c.total)), row("  Tunai", num(c.cash)));
  }
  if (r.note) lines.push(dash, ...wrap(`Catatan: ${r.note}`));
  lines.push(eq);
  return lines.join("\n");
}
