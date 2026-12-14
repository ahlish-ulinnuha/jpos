"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseStockForm } from "@/lib/forms";
import { changeStock, stockOf } from "@/lib/stock";

function back(key: "ok" | "error", msg: string): never {
  redirect(`/inventori?${key}=${encodeURIComponent(msg)}`);
}

export async function adjustStock(form: FormData) {
  const session = await requireOwner();
  const parsed = parseStockForm(form);
  if (!parsed.ok) back("error", parsed.error);
  const { productId, type, qty, reason } = parsed.data;
  const { name, stock } = await db.$transaction(async (tx) => {
    const now = await stockOf(tx, session.outletId, productId);
    const delta = type === "STOCK_IN" ? qty : qty - now;
    const stock = await changeStock(tx, session.outletId, productId, delta, type, reason);
    const p = await tx.product.update({ where: { id: productId }, data: { trackStock: true } });
    return { name: p.name, stock };
  });
  revalidatePath("/inventori");
  back("ok", `Stok ${name} sekarang ${stock}`);
}

export async function trackProduct(form: FormData) {
  await requireOwner();
  const id = String(form.get("productId") ?? "");
  if (!id) back("error", "Pilih produk");
  const p = await db.product.update({ where: { id }, data: { trackStock: true } });
  revalidatePath("/inventori");
  back("ok", `${p.name} sekarang dipantau. Isi stok awal lewat Stok masuk.`);
}
