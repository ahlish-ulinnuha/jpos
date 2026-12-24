import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { DEVICE_COOKIE, deviceAllowed, SESSION_COOKIE, verifyDevice, verifySession, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

const SEEN_EVERY_MS = 60_000;

/** Kasir dianggap aktif bila memakai aplikasi di outlet ini dalam rentang waktu ini. */
export const ACTIVE_WINDOW_MS = 15 * 60_000;

/** Tandai akun sudah keluar, supaya tidak lagi terlihat aktif. */
export async function markSignedOut(): Promise<void> {
  const session = await getSession();
  if (session) await db.user.update({ where: { id: session.userId }, data: { lastSeenAt: null } }).catch(() => {});
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  // Akun yang dinonaktifkan Owner langsung keluar, walau sesinya belum habis. Begitu juga tablet yang
  // login outletnya sudah tidak berlaku (password outlet diganti atau semua tablet dikeluarkan).
  // Kasir hanya di outletnya sendiri (plus outlet tambahan bila multi outlet); Admin bisa membuka outlet mana saja.
  const [user, outlet] = await Promise.all([
    db.user.findUnique({ where: { id: session.userId }, select: { active: true, outletId: true, role: true, lastSeenAt: true, lastSeenOutletId: true, extraOutlets: { where: { outletId: session.outletId }, select: { outletId: true } } } }),
    db.outlet.findUnique({ where: { id: session.outletId }, select: { id: true, loginPasswordHash: true, loginVersion: true } }),
  ]);
  if (!user?.active || !outlet || user.role !== session.role || (user.role !== "OWNER" && user.outletId !== session.outletId && user.extraOutlets.length === 0)) redirect("/logout");
  const device = await verifyDevice((await cookies()).get(DEVICE_COOKIE)?.value);
  // Owner yang masuk dengan email (misal dari laptop/HP) tidak perlu login outlet tablet.
  if (session.via !== "email" && !deviceAllowed(outlet, device)) redirect("/logout");
  // Catat kapan terakhir aktif, paling sering sekali per menit agar tidak menulis di tiap permintaan.
  const now = Date.now();
  if (user.lastSeenOutletId !== session.outletId || !user.lastSeenAt || now - user.lastSeenAt.getTime() > SEEN_EVERY_MS) {
    await db.user.update({ where: { id: session.userId }, data: { lastSeenAt: new Date(now), lastSeenOutletId: session.outletId } }).catch(() => {});
  }
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireSession();
  if (session.role !== "OWNER") redirect("/kasir?akses=owner");
  return session;
}
