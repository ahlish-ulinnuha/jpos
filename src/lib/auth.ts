import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { DEVICE_COOKIE, deviceAllowed, SESSION_COOKIE, verifyDevice, verifySession, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  // Akun yang dinonaktifkan Owner langsung keluar, walau sesinya belum habis. Begitu juga tablet yang
  // login outletnya sudah tidak berlaku (password outlet diganti atau semua tablet dikeluarkan).
  const user = await db.user.findUnique({
    where: { id: session.userId },
    select: { active: true, outletId: true, outlet: { select: { id: true, loginPasswordHash: true, loginVersion: true } } },
  });
  if (!user?.active || user.outletId !== session.outletId) redirect("/logout");
  const device = await verifyDevice((await cookies()).get(DEVICE_COOKIE)?.value);
  if (!deviceAllowed(user.outlet, device)) redirect("/logout");
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireSession();
  if (session.role !== "OWNER") redirect("/kasir?akses=owner");
  return session;
}
