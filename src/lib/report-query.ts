import "server-only";
import { db } from "./db";
import { isDateString, jakartaRange, todayJakarta } from "./dates";
import type { ReportSale } from "./report";

export function reportPeriod(sp: { dari?: string; sampai?: string }) {
  const today = todayJakarta();
  let from = isDateString(sp.dari) ? sp.dari : today;
  let to = isDateString(sp.sampai) ? sp.sampai : from;
  if (to < from) [from, to] = [to, from];
  return { from, to };
}

/** Penjualan lunas (tidak termasuk yang dibatalkan) dalam rentang tanggal Jakarta. */
export async function loadReportSales(outletId: string, from: string, to: string) {
  const sales = await db.sale.findMany({
    where: { outletId, status: "PAID", paidAt: jakartaRange(from, to) },
    orderBy: { paidAt: "asc" },
    include: {
      items: { select: { productId: true, name: true, price: true, qty: true, product: { select: { cost: true } } } },
      payments: { select: { method: true, amount: true } },
      user: { select: { name: true } },
    },
  });
  return sales.map((s): Omit<typeof s, "items"> & Pick<ReportSale, "items"> => ({
    ...s,
    items: s.items.map((i) => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, cost: i.product.cost })),
  }));
}
