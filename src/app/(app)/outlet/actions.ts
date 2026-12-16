"use server";

import bcrypt from "bcryptjs";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { CODE_RE, normCode } from "@/lib/order-number";
import { DEVICE_COOKIE, deviceCookieOptions, SESSION_COOKIE, sessionCookieOptions, signDevice, signSession } from "@/lib/session";

function back(key: "ok" | "error", msg: string): never {
  redirect(`/outlet?${key}=${encodeURIComponent(msg)}`);
}

const text = (form: FormData, k: string, max: number) => String(form.get(k) ?? "").trim().slice(0, max);

export async function saveOutletInfo(form: FormData) {
  const session = await requireOwner();
  const name = text(form, "name", 60);
  const brand = text(form, "brand", 60);
  if (!name || !brand) back("error", "Nama outlet dan nama usaha wajib diisi");
  await db.outlet.update({
    where: { id: session.outletId },
    data: { name, brand, tagline: text(form, "tagline", 80) || null, address: text(form, "address", 200) || null },
  });
  revalidatePath("/", "layout");
  back("ok", "Data outlet disimpan");
}

/** Tablet yang dipakai Owner tetap masuk setelah login outlet diubah; tablet lain harus masuk lagi. */
async function keepThisDevice(outletId: string, v: number) {
  (await cookies()).set(DEVICE_COOKIE, await signDevice({ outletId, v }), deviceCookieOptions);
}

export async function saveOutletLogin(form: FormData) {
  const session = await requireOwner();
  const username = text(form, "username", 40).toLowerCase();
  const password = String(form.get("password") ?? "");
  const confirm = String(form.get("confirm") ?? "");
  if (!/^[a-z0-9._-]{4,40}$/.test(username)) back("error", "Username outlet minimal 4 karakter: huruf kecil, angka, titik, - atau _");
  const outlet = await db.outlet.findUniqueOrThrow({ where: { id: session.outletId } });
  if (!password && !outlet.loginPasswordHash) back("error", "Isi password untuk mengaktifkan login outlet");
  if (password && password.length < 8) back("error", "Password outlet minimal 8 karakter");
  if (password !== confirm) back("error", "Ulangi password belum sama");
  try {
    const updated = await db.outlet.update({
      where: { id: outlet.id },
      data: {
        loginUsername: username,
        ...(password ? { loginPasswordHash: await bcrypt.hash(password, 10), loginVersion: { increment: 1 } } : {}),
      },
    });
    await keepThisDevice(outlet.id, updated.loginVersion);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back("error", `Username ${username} sudah dipakai outlet lain`);
    throw e;
  }
  back("ok", password ? "Login outlet disimpan. Tablet lain perlu masuk outlet lagi dengan password baru." : "Username outlet disimpan");
}

export async function signOutAllDevices() {
  const session = await requireOwner();
  const updated = await db.outlet.update({ where: { id: session.outletId }, data: { loginVersion: { increment: 1 } } });
  await keepThisDevice(session.outletId, updated.loginVersion);
  back("ok", "Semua tablet lain dikeluarkan dan perlu masuk outlet lagi");
}

export async function disableOutletLogin() {
  const session = await requireOwner();
  await db.outlet.update({ where: { id: session.outletId }, data: { loginPasswordHash: null, loginVersion: { increment: 1 } } });
  back("ok", "Login outlet dimatikan. Tablet langsung ke layar PIN.");
}

/** Tambah outlet baru. Pengaturan struk, poin, dan kunci layar disalin dari outlet yang sedang dibuka. */
export async function createOutlet(form: FormData) {
  const session = await requireOwner();
  const name = text(form, "name", 60);
  const code = normCode(form.get("code"));
  if (!name) back("error", "Isi nama outlet baru");
  if (!CODE_RE.test(code)) back("error", "Kode outlet harus 2 huruf/angka, contoh KD");
  const from = await db.outlet.findUniqueOrThrow({ where: { id: session.outletId } });
  try {
    await db.outlet.create({
      data: {
        name,
        code,
        brand: from.brand,
        tagline: from.tagline,
        address: text(form, "address", 200) || null,
        receiptFooter: from.receiptFooter,
        receiptMessages: from.receiptMessages,
        autoLockMinutes: from.autoLockMinutes,
        pointEvery: from.pointEvery,
        pointMode: from.pointMode,
        pointTiers: from.pointTiers ?? undefined,
      },
    });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back("error", `Kode outlet ${code} sudah dipakai outlet lain`);
    throw e;
  }
  back("ok", `Outlet "${name}" ditambahkan. Tekan Buka untuk pindah ke outlet itu, lalu buat akun kasirnya.`);
}

/** Owner pindah ke outlet lain di tablet ini. Tablet ikut masuk ke outlet itu bila outlet memakai login outlet. */
export async function switchOutlet(outletId: string) {
  const session = await requireOwner();
  const target = await db.outlet.findUnique({ where: { id: outletId } });
  if (!target) back("error", "Outlet tidak ditemukan");
  const store = await cookies();
  store.set(SESSION_COOKIE, await signSession({ ...session, outletId: target.id }), sessionCookieOptions);
  if (target.loginPasswordHash) await keepThisDevice(target.id, target.loginVersion);
  revalidatePath("/", "layout");
  redirect(`/outlet?ok=${encodeURIComponent(`Sekarang membuka outlet ${target.name}`)}`);
}
