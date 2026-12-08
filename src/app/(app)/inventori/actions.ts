"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseStockForm } from "@/lib/forms";

function back(key: "ok" | "error", msg: string): never {
  redirect(`/inventori?${key}=${encodeURIComponent(msg)}`);
}

export async function adjustStock(form: FormData) {
  await requireOwner();
  const parsed = parseStockForm(form);
  if (!parsed.ok) back("error", parsed.error);
  const { productId, type, qty, reason } = parsed.data;
  const product = await db.$transaction(async (tx) => {
    const p = await tx.product.findUniqueOrThrow({ where: { id: productId } });
    const delta = type === "STOCK_IN" ? qty : qty - p.stock;
    await tx.stockMovement.create({ data: { productId, type, qty: delta, reason } });
    return tx.product.update({ where: { id: productId }, data: { stock: { increment: delta }, trackStock: true } });
  });
  revalidatePath("/inventori");
  back("ok", `Stok ${product.name} sekarang ${product.stock}`);
}

export async function trackProduct(form: FormData) {
  await requireOwner();
  const id = String(form.get("productId") ?? "");
  if (!id) back("error", "Pilih produk");
  const p = await db.product.update({ where: { id }, data: { trackStock: true } });
  revalidatePath("/inventori");
  back("ok", `${p.name} sekarang dipantau. Isi stok awal lewat Stok masuk.`);
}
