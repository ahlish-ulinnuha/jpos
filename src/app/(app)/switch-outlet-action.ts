"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { userOutletIds } from "@/lib/pin";
import { DEVICE_COOKIE, deviceAllowed, deviceCookieOptions, SESSION_COOKIE, sessionCookieOptions, signDevice, signSession, verifyDevice } from "@/lib/session";

/** Halaman tujuan setelah pindah outlet: menu yang sama (bagian pertama alamat), supaya halaman detail outlet lama tidak terbuka. */
function landing(path: string): string {
  const first = /^\/[a-z0-9-]+/.exec(path)?.[0];
  return first ?? "/kasir";
}

/**
 * Pindah outlet dari header. Admin bisa ke semua outlet; kasir multi outlet hanya ke outletnya.
 * Tablet yang sudah login outlet: Admin ikut memindahkan login outlet tablet, kasir tidak boleh
 * masuk ke outlet yang memakai login outlet bila tablet ini belum masuk outlet itu.
 */
export async function switchOutletHeader(outletId: string, path: string): Promise<{ error: string } | void> {
  const session = await requireSession();
  if (outletId === session.outletId) return;
  const target = await db.outlet.findUnique({ where: { id: outletId }, select: { id: true, name: true, loginPasswordHash: true, loginVersion: true } });
  if (!target) return { error: "Outlet tidak ditemukan" };
  const owner = session.role === "OWNER";
  if (!owner) {
    const user = await db.user.findUniqueOrThrow({ where: { id: session.userId }, select: { outletId: true } });
    if (!(await userOutletIds(session.userId, user.outletId)).includes(target.id)) return { error: "Akun ini tidak bisa membuka outlet itu" };
  }
  const store = await cookies();
  const device = await verifyDevice(store.get(DEVICE_COOKIE)?.value);
  if (session.via !== "email" && !deviceAllowed(target, device)) {
    if (!owner) return { error: `Tablet ini belum masuk login outlet ${target.name}. Minta Admin membukanya.` };
    store.set(DEVICE_COOKIE, await signDevice({ outletId: target.id, v: target.loginVersion }), deviceCookieOptions);
  }
  store.set(SESSION_COOKIE, await signSession({ ...session, outletId: target.id }), sessionCookieOptions);
  revalidatePath("/", "layout");
  redirect(landing(path));
}
