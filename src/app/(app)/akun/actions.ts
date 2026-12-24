"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseUserForm, WEAK_PINS } from "@/lib/user-form";
import { canLoginAt, pinTaken, randomPin, userOutletIds } from "@/lib/pin";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function saveUser(id: string | null, form: FormData) {
  const session = await requireOwner();
  const self = id ? `/akun/${id}` : "/akun/baru";
  const parsed = parseUserForm(form, !id);
  if (!parsed.ok) back(self, "error", parsed.error);
  const { name, code, role, active, pin, email, password } = parsed.data;
  const current = id ? await db.user.findFirst({ where: { id, ...canLoginAt([session.outletId]) } }) : null;
  if (id && !current) back("/akun", "error", "Akun tidak ditemukan");

  // Jangan sampai outlet tanpa Owner aktif, atau Owner mengunci dirinya sendiri.
  if (current && current.role === "OWNER" && (role !== "OWNER" || !active)) {
    if (current.id === session.userId) back(self, "error", "Tidak bisa menonaktifkan atau menurunkan akun Admin yang sedang dipakai");
    const owners = await db.user.count({ where: { role: "OWNER", active: true } });
    if (owners <= 1) back(self, "error", "Harus ada minimal satu Admin aktif");
  }
  // Kasir multi outlet: outlet tambahan yang dicentang (selain outlet asal).
  const home = current?.outletId ?? session.outletId;
  const allOutlets = await db.outlet.findMany({ select: { id: true, name: true, code: true } });
  const extra = role === "OWNER" || form.get("outletMode") !== "multi" ? [] : form.getAll("extraOutlet").map(String).filter((o) => o !== home && allOutlets.some((x) => x.id === o));
  const before = current ? (await userOutletIds(current.id, current.outletId)).slice(1) : [];
  const added = extra.filter((o) => !before.includes(o));
  // PIN lama tidak bisa dicek terhadap kasir di outlet baru (hanya tersimpan acak), jadi minta PIN baru.
  if (current && added.length && !pin) back(self, "error", "Isi PIN baru saat menambah outlet, supaya PIN dipastikan tidak bentrok dengan kasir di outlet itu");
  // Kode kasir dipakai di nomor invoice, jadi tidak boleh sama dengan kasir lain di outlet tambahan.
  for (const o of extra) {
    const clash = await db.user.findFirst({ where: { code, active: true, NOT: current ? { id: current.id } : undefined, OR: [{ outletId: o }, { extraOutlets: { some: { outletId: o } } }] }, select: { name: true } });
    if (clash) back(self, "error", `Kode kasir ${code} sudah dipakai ${clash.name} di ${allOutlets.find((x) => x.id === o)?.name}. Pilih kode lain.`);
  }
  if (pin && WEAK_PINS.has(pin)) back(self, "error", "PIN terlalu mudah ditebak, pilih 6 angka lain");
  if (pin && active && (await pinTaken([home, ...extra], role, pin, id))) back(self, "error", "PIN sudah dipakai akun lain, pilih PIN berbeda");
  // Mengaktifkan lagi akun lama butuh PIN baru, karena PIN lamanya bisa saja sudah dipakai akun lain.
  if (!pin && current && active && !current.active) back(self, "error", "Isi PIN baru untuk mengaktifkan lagi akun ini");

  // Email baru (atau yang diganti) wajib disertai kata sandi.
  if (email && !password && !(current?.passwordHash && current.email === email)) back(self, "error", "Isi kata sandi untuk login email");
  const login = email ? { email, ...(password ? { passwordHash: await bcrypt.hash(password, 10) } : {}) } : { email: null, passwordHash: null };
  const data = { name, code, role, active, ...login, ...(pin ? { pinHash: await bcrypt.hash(pin, 10) } : {}) };
  try {
    const saved = current
      ? await db.user.update({ where: { id: current.id }, data })
      : await db.user.create({ data: { ...data, outletId: session.outletId, pinHash: await bcrypt.hash(pin!, 10) } });
    await db.$transaction([
      db.userOutlet.deleteMany({ where: { userId: saved.id, outletId: { notIn: extra } } }),
      db.userOutlet.createMany({ data: extra.map((outletId) => ({ userId: saved.id, outletId })), skipDuplicates: true }),
    ]);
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

/** Admin mereset PIN akun: dibuatkan PIN acak 6 angka yang belum dipakai, ditampilkan sekali ke Admin. */
export async function resetPin(id: string): Promise<{ ok: true; pin: string; name: string } | { ok: false; error: string }> {
  const session = await requireOwner();
  const u = await db.user.findFirst({ where: { id, ...canLoginAt([session.outletId]) } });
  if (!u) return { ok: false, error: "Akun tidak ditemukan" };
  for (let i = 0; i < 20; i++) {
    const pin = randomPin();
    if (await pinTaken(await userOutletIds(u.id, u.outletId), u.role, pin, u.id)) continue;
    await db.user.update({ where: { id }, data: { pinHash: await bcrypt.hash(pin, 10) } });
    revalidatePath("/akun");
    return { ok: true, pin, name: u.name };
  }
  return { ok: false, error: "Gagal membuat PIN baru, coba lagi" };
}
