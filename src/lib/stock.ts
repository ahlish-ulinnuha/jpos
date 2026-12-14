import type { Prisma, StockMovementType } from "@prisma/client";
import { db } from "./db";

type Tx = Prisma.TransactionClient | typeof db;

/**
 * Stok per outlet. Sebelum multi outlet, stok tersimpan di Product.stock; itu dianggap stok outlet pertama
 * (yang paling lama dibuat) sampai baris ProductStock-nya dibuat saat stok pertama kali berubah. Outlet lain
 * mulai dari 0.
 */
async function homeOutletId(tx: Tx): Promise<string | null> {
  const first = await tx.outlet.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  return first?.id ?? null;
}

/** Stok tiap produk di satu outlet. */
export async function stockMap(tx: Tx, outletId: string, products: { id: string; stock: number }[]): Promise<Map<string, number>> {
  const [rows, home] = await Promise.all([
    tx.productStock.findMany({ where: { outletId, productId: { in: products.map((p) => p.id) } } }),
    homeOutletId(tx),
  ]);
  const byId = new Map(rows.map((r) => [r.productId, r.stock]));
  return new Map(products.map((p) => [p.id, byId.get(p.id) ?? (outletId === home ? p.stock : 0)]));
}

/** Ubah stok satu produk di satu outlet dan catat riwayatnya. Mengembalikan stok baru. */
export async function changeStock(
  tx: Tx,
  outletId: string,
  productId: string,
  delta: number,
  type: StockMovementType,
  reason: string | null,
): Promise<number> {
  const product = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { id: true, stock: true } });
  const start = (await stockMap(tx, outletId, [product])).get(productId) ?? 0;
  const row = await tx.productStock.upsert({
    where: { outletId_productId: { outletId, productId } },
    create: { outletId, productId, stock: start + delta },
    update: { stock: { increment: delta } },
  });
  await tx.stockMovement.create({ data: { productId, outletId, type, qty: delta, reason } });
  return row.stock;
}

/** Stok sekarang satu produk di satu outlet. */
export async function stockOf(tx: Tx, outletId: string, productId: string): Promise<number> {
  const product = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { id: true, stock: true } });
  return (await stockMap(tx, outletId, [product])).get(productId) ?? 0;
}
