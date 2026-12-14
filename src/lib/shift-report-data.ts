import "server-only";
import { db } from "./db";
import { textLines } from "./receipt-data";
import type { ShiftReportInput } from "./shift-report";

/** Data laporan tutup kasir satu shift (null bila bukan milik outlet ini). */
export async function loadShiftReport(shiftId: string, outletId: string): Promise<(ShiftReportInput & { id: string }) | null> {
  const shift = await db.shift.findFirst({
    where: { id: shiftId, outletId },
    include: {
      outlet: true,
      user: { select: { name: true } },
      sales: { where: { status: { in: ["PAID", "VOID"] } }, select: { status: true, total: true, discount: true, payments: { select: { method: true, amount: true } }, user: { select: { name: true } } } },
    },
  });
  if (!shift) return null;
  const held = await db.sale.aggregate({
    where: { outletId, status: "HELD", createdAt: { gte: shift.openedAt, ...(shift.closedAt ? { lt: shift.closedAt } : {}) } },
    _count: true,
    _sum: { total: true },
  });
  const paid = shift.sales.filter((s) => s.status === "PAID");
  const voided = shift.sales.filter((s) => s.status === "VOID");
  const o = shift.outlet;
  return {
    id: shift.id,
    header: textLines(o.receiptHeader) ?? [o.brand.toUpperCase(), o.name, ...(o.tagline ? [o.tagline] : [])],
    outlet: o.name,
    openedBy: shift.user.name,
    openedAt: shift.openedAt,
    closedAt: shift.closedAt,
    openingCash: shift.openingCash,
    countedCash: shift.countedCash,
    note: shift.note,
    sales: paid,
    voided: { count: voided.length, total: voided.reduce((a, s) => a + s.total, 0) },
    held: { count: held._count, total: held._sum.total ?? 0 },
    printedAt: new Date(),
  };
}
