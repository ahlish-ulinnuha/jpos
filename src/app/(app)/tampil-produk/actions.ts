"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";

type Result = { ok: true } | { ok: false; error: string };

/** Owner selalu boleh; Kasir hanya bila Owner mengizinkan di Pengaturan outlet ini. */
export async function canHideProducts(outletId: string, role: string): Promise<boolean> {
  if (role === "OWNER") return true;
  const o = await db.outlet.findUnique({ where: { id: outletId }, select: { kasirCanHideProducts: true } });
  return !!o?.kasirCanHideProducts;
}

/** Sembunyikan atau tampilkan lagi satu produk di layar Kasir outlet ini. */
export async function setProductHidden(productId: string, hidden: boolean): Promise<Result> {
  const session = await requireSession();
  if (!(await canHideProducts(session.outletId, session.role))) return { ok: false, error: "Akses ini sedang ditutup Admin" };
  const key = { outletId_productId: { outletId: session.outletId, productId } };
  if (hidden) {
    await db.hiddenProduct.upsert({ where: key, create: { outletId: session.outletId, productId, hiddenBy: session.name }, update: {} });
  } else {
    await db.hiddenProduct.deleteMany({ where: { outletId: session.outletId, productId } });
  }
  revalidatePath("/kasir");
  return { ok: true };
}
