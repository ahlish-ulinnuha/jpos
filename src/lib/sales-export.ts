import "server-only";
import { db } from "./db";
import { fmtDateTime, jakartaRange } from "./dates";
import { netPayments } from "./report";
import type { Cell } from "./xlsx-write";

/**
 * Daftar transaksi untuk diekspor (Excel/CSV): lunas, dan bila `withVoid` juga yang dibatalkan, menurut tanggal
 * bayar di Jakarta. `q` mencari nomor order atau nama pelanggan.
 */
export async function salesExportRows(opts: { outletId: string; from: string; to: string; q?: string; withVoid?: boolean }): Promise<Cell[][]> {
  const sales = await db.sale.findMany({
    where: {
      outletId: opts.outletId,
      status: { in: opts.withVoid ? ["PAID", "VOID"] : ["PAID"] },
      paidAt: jakartaRange(opts.from, opts.to),
      ...(opts.q
        ? {
            OR: [
              { number: { contains: opts.q, mode: "insensitive" } },
              { customerName: { contains: opts.q, mode: "insensitive" } },
              { payments: { some: { note: { contains: opts.q, mode: "insensitive" } } } },
            ],
          }
        : {}),
    },
    orderBy: { paidAt: "asc" },
    include: {
      items: { select: { name: true, qty: true, price: true, note: true } },
      payments: { select: { method: true, amount: true, note: true } },
      user: { select: { name: true } },
    },
  });
  const methods = [...new Set(sales.flatMap((s) => s.payments.map((p) => p.method)))].sort();
  return [
    [
      "Waktu",
      "No. Order",
      "Status",
      "Pelanggan",
      "Jenis Order",
      "Kasir",
      "Item",
      "Jumlah Item",
      "Subtotal",
      "Diskon",
      "Promo",
      "Total",
      ...methods,
      "Kembalian",
      "Catatan QRIS",
      "Catatan",
      "Di majoo",
      ...(opts.withVoid ? ["Alasan Batal", "Dibatalkan Oleh"] : []),
    ],
    ...sales.map((s) => {
      const net = netPayments(s);
      const paid = s.payments.reduce((a, p) => a + p.amount, 0);
      return [
        fmtDateTime(s.paidAt ?? s.createdAt),
        s.number,
        s.status === "VOID" ? "Batal" : "Lunas",
        s.customerName ? (s.customerId ? s.customerName : `Guest - ${s.customerName}`) : "",
        s.orderType,
        s.user.name,
        s.items.map((i) => `${i.qty}x ${i.name}${i.note ? ` (${i.note})` : ""}`).join("; "),
        s.items.reduce((a, i) => a + i.qty, 0),
        s.subtotal,
        s.discount,
        s.promoName ?? "",
        s.total,
        ...methods.map((m) => net[m] ?? null),
        Math.max(0, paid - s.total),
        s.payments.map((p) => p.note).filter(Boolean).join("; "),
        s.note ?? "",
        s.majooAt ? `Sudah (${fmtDateTime(s.majooAt)}${s.majooByName ? `, ${s.majooByName}` : ""})` : "Belum",
        ...(opts.withVoid ? [s.voidReason ?? "", [s.voidedByName, s.voidApprovedByName && s.voidApprovedByName !== s.voidedByName ? `disetujui ${s.voidApprovedByName}` : ""].filter(Boolean).join(", ")] : []),
      ];
    }),
  ];
}
