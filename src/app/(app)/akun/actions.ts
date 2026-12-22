"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseUserForm, WEAK_PINS } from "@/lib/user-form";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

/**
 * PIN dipakai untuk mengenali kasir saat login, jadi tidak boleh sama dengan PIN akun aktif lain yang bisa
 * masuk di outlet yang sama. Owner bisa masuk di semua outlet, jadi PIN Owner dibandingkan dengan semua akun.
 */
async function pinTaken(outletId: string, role: "OWNER" | "KASIR", pin: string, exceptId: string | null) {
  const others = await db.user.findMany({
    where: { active: true, NOT: exceptId ? { id: exceptId } : undefined, ...(role === "OWNER" ? {} : { OR: [{ outletId }, { role: "OWNER" }] }) },
  });
  for (const u of others) if (await bcrypt.compare(pin, u.pinHash)) return true;
  return false;
}

export async function saveUser(id: string | null, form: FormData) {
  const session = await requireOwner();
  const self = id ? `/akun/${id}` : "/akun/baru";
  const parsed = parseUserForm(form, !id);
  if (!parsed.ok) back(self, "error", parsed.error);
  const { name, code, role, active, pin, email, password } = parsed.data;
  const current = id ? await db.user.findFirst({ where: { id, OR: [{ outletId: session.outletId }, { role: "OWNER" }] } }) : null;
  if (id && !current) back("/akun", "error", "Akun tidak ditemukan");

  // Jangan sampai outlet tanpa Owner aktif, atau Owner mengunci dirinya sendiri.
  if (current && current.role === "OWNER" && (role !== "OWNER" || !active)) {
    if (current.id === session.userId) back(self, "error", "Tidak bisa menonaktifkan atau menurunkan akun Admin yang sedang dipakai");
    const owners = await db.user.count({ where: { role: "OWNER", active: true } });
    if (owners <= 1) back(self, "error", "Harus ada minimal satu Admin aktif");
  }
  if (pin && WEAK_PINS.has(pin)) back(self, "error", "PIN terlalu mudah ditebak, pilih 6 angka lain");
  if (pin && active && (await pinTaken(current?.outletId ?? session.outletId, role, pin, id))) back(self, "error", "PIN sudah dipakai akun lain, pilih PIN berbeda");
  // Mengaktifkan lagi akun lama butuh PIN baru, karena PIN lamanya bisa saja sudah dipakai akun lain.
  if (!pin && current && active && !current.active) back(self, "error", "Isi PIN baru untuk mengaktifkan lagi akun ini");

  // Email baru (atau yang diganti) wajib disertai kata sandi.
  if (email && !password && !(current?.passwordHash && current.email === email)) back(self, "error", "Isi kata sandi untuk login email");
  const login = email ? { email, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) } : { email: null, passwordHash: null };
  const data = { name, code, role, active, ...login, ...(pin ? { pinHash: await bcrypt.hash(pin, 10) } : {}) };
  try {
    if (current) await db.user.update({ where: { id: current.id }, data });
    else await db.user.create({ data: { ...data, outletId: session.outletId, pinHash: await bcrypt.hash(pin!, 10) } });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
      const field = String((e.meta?.target as string[] | string | undefined) ?? "");
      back(self, "error", field.includes("email") ? `Email ${email} sudah dipakai akun lain` : `Kode kasir ${code} sudah dipakai akun lain`);
    }
    throw e;
  }
  revalidatePath("/akun");
  back("/akun", "ok", `Akun "${name}" disimpan`);
}
