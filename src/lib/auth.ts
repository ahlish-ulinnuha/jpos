import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, verifySession, type Session } from "./session";

export async function getSession(): Promise<Session | null> {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
}

export async function requireSession(): Promise<Session> {
  const session = await getSession();
  if (!session) redirect("/login");
  // Akun yang dinonaktifkan Owner langsung keluar, walau sesinya belum habis.
  const user = await db.user.findUnique({ where: { id: session.userId }, select: { active: true } });
  if (!user?.active) redirect("/logout");
  return session;
}

export async function requireOwner(): Promise<Session> {
  const session = await requireSession();
  if (session.role !== "OWNER") redirect("/kasir?akses=owner");
  return session;
}
