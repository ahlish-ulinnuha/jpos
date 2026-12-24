"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { pinTaken, userOutletIds } from "@/lib/pin";
import { WEAK_PINS } from "@/lib/user-form";

function back(key: "ok" | "error", msg: string): never {
  redirect(`/pin?${key}=${encodeURIComponent(msg)}`);
}

/** Ganti PIN akun sendiri: PIN lama harus benar, PIN baru 6 angka, tidak mudah ditebak, dan belum dipakai akun lain. */
export async function changeMyPin(form: FormData) {
  const session = await requireSession();
  const oldPin = String(form.get("oldPin") ?? "");
  const pin = String(form.get("pin") ?? "");
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || !(await bcrypt.compare(oldPin, user.pinHash))) {
    await new Promise((r) => setTimeout(r, 400));
    back("error", "PIN lama salah");
  }
  if (!/^\d{6}$/.test(pin)) back("error", "PIN baru harus 6 angka");
  if (pin !== String(form.get("pin2") ?? "")) back("error", "Ulangi PIN baru dengan angka yang sama");
  if (pin === oldPin) back("error", "PIN baru sama dengan PIN lama");
  if (WEAK_PINS.has(pin)) back("error", "PIN terlalu mudah ditebak, pilih 6 angka lain");
  if (await pinTaken(await userOutletIds(user!.id, user!.outletId), user!.role, pin, user!.id)) back("error", "PIN sudah dipakai akun lain, pilih PIN berbeda");
  await db.user.update({ where: { id: user!.id }, data: { pinHash: await bcrypt.hash(pin, 10) } });
  back("ok", "PIN berhasil diganti. Pakai PIN baru saat login berikutnya.");
}
