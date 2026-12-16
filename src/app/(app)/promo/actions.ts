"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parsePromoForm } from "@/lib/promo-form";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function savePromo(id: string | null, form: FormData) {
  await requireOwner();
  const self = id ? `/promo/${id}` : "/promo/baru";
  const parsed = parsePromoForm(form);
  if (!parsed.ok) back(self, "error", parsed.error);
  const data = { ...parsed.data, scope: "PRODUCT" };
  if (id) await db.promo.update({ where: { id }, data });
  else await db.promo.create({ data });
  revalidatePath("/promo");
  revalidatePath("/kasir");
  back("/promo", "ok", `Promo "${data.name}" disimpan`);
}

export async function togglePromo(id: string) {
  await requireOwner();
  const p = await db.promo.findUnique({ where: { id }, select: { active: true, name: true } });
  if (!p) back("/promo", "error", "Promo tidak ditemukan");
  await db.promo.update({ where: { id }, data: { active: !p.active } });
  revalidatePath("/promo");
  revalidatePath("/kasir");
  back("/promo", "ok", `Promo "${p.name}" ${p.active ? "dimatikan" : "diaktifkan"}`);
}

export async function deletePromo(id: string) {
  await requireOwner();
  const p = await db.promo.delete({ where: { id } }).catch(() => null);
  revalidatePath("/promo");
  revalidatePath("/kasir");
  back("/promo", "ok", p ? `Promo "${p.name}" dihapus` : "Promo sudah dihapus");
}
