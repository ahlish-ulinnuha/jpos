"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseRupiah } from "@/lib/forms";

function back(key: "ok" | "error", msg: string): never {
  redirect(`/shift?${key}=${encodeURIComponent(msg)}`);
}

export async function openShift(form: FormData) {
  const session = await requireSession();
  const cash = parseRupiah(String(form.get("openingCash") ?? ""));
  if (cash === null || Number.isNaN(cash)) back("error", "Isi modal awal di laci (boleh 0)");
  const open = await db.shift.findFirst({ where: { outletId: session.outletId, closedAt: null } });
  if (open) back("error", "Kasir sudah dibuka");
  await db.shift.create({ data: { outletId: session.outletId, userId: session.userId, openingCash: cash } });
  revalidatePath("/kasir");
  redirect("/kasir");
}

export async function closeShift(form: FormData) {
  const session = await requireSession();
  const counted = parseRupiah(String(form.get("countedCash") ?? ""));
  if (counted === null || Number.isNaN(counted)) back("error", "Isi jumlah uang hasil hitung di laci");
  const open = await db.shift.findFirst({ where: { outletId: session.outletId, closedAt: null } });
  if (!open) back("error", "Tidak ada kasir yang sedang buka");
  const held = await db.sale.count({ where: { outletId: session.outletId, status: "HELD" } });
  if (held && form.get("ignoreHeld") !== "on") back("error", `Masih ada ${held} order di Daftar Order. Selesaikan dulu atau centang "tetap tutup".`);
  await db.shift.update({ where: { id: open.id }, data: { closedAt: new Date(), countedCash: counted, note: String(form.get("note") ?? "").trim() || null } });
  revalidatePath("/kasir");
  redirect(`/shift/${open.id}?ok=${encodeURIComponent("Kasir ditutup. Cetak laporannya di bawah.")}`);
}
