"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";

export async function voidSale(id: string, form: FormData) {
  const session = await requireOwner();
  const reason = String(form.get("reason") ?? "").trim();
  const self = `/penjualan/${id}`;
  if (!reason) redirect(`${self}?error=${encodeURIComponent("Tulis alasan pembatalan")}`);
  await db.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({ where: { id, outletId: session.outletId, status: "PAID" }, include: { items: { include: { product: true } } } });
    if (!sale) throw new Error("Transaksi tidak ditemukan atau sudah dibatalkan");
    await tx.sale.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason: reason } });
    for (const i of sale.items.filter((x) => x.product.trackStock)) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.qty } } });
      await tx.stockMovement.create({ data: { productId: i.productId, type: "ADJUSTMENT", qty: i.qty, reason: `Batal ${sale.number}` } });
    }
  });
  revalidatePath("/penjualan");
  redirect(`${self}?ok=${encodeURIComponent("Transaksi dibatalkan")}`);
}
