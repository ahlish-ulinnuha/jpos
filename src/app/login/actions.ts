"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { markSignedOut } from "@/lib/auth";
import { db } from "@/lib/db";
import { canLoginAt } from "@/lib/pin";
import {
  DEVICE_COOKIE,
  deviceAllowed,
  deviceCookieOptions,
  SESSION_COOKIE,
  sessionCookieOptions,
  signDevice,
  signSession,
  verifyDevice,
} from "@/lib/session";

export type LoginState = { error?: string };

// Jeda singkat agar tebakan PIN/password beruntun lebih lambat.
const slow = () => new Promise((r) => setTimeout(r, 400));

export async function loginWithPin(outletId: string, pin: string): Promise<LoginState> {
  if (!/^\d{6}$/.test(pin)) return { error: "PIN harus 6 angka" };
  const store = await cookies();
  const outlet = await db.outlet.findUnique({ where: { id: outletId }, select: { id: true, loginPasswordHash: true, loginVersion: true } });
  if (!outlet) return { error: "Outlet tidak ditemukan" };
  if (!deviceAllowed(outlet, await verifyDevice(store.get(DEVICE_COOKIE)?.value))) {
    return { error: "Tablet ini perlu masuk outlet dulu. Muat ulang halaman." };
  }
  // Kasir hanya bisa masuk di outletnya (dan outlet tambahannya); Admin bisa masuk di outlet mana saja.
  const users = await db.user.findMany({ where: { active: true, ...canLoginAt([outletId]) } });
  const matches = [];
  for (const user of users) if (await bcrypt.compare(pin, user.pinHash)) matches.push(user);
  // Dua akun dengan PIN sama di outlet ini: jangan tebak siapa yang login.
  if (matches.length > 1) return { error: "PIN ini dipakai lebih dari satu akun. Minta Admin mereset PIN salah satunya." };
  if (matches.length === 1) {
    const user = matches[0];
    const token = await signSession({ userId: user.id, outletId, name: user.name, role: user.role });
    store.set(SESSION_COOKIE, token, sessionCookieOptions);
    redirect("/kasir");
  }
  await slow();
  return { error: "PIN salah, coba lagi" };
}

/** Login Owner dengan email + kata sandi (halaman /auth/login). Bisa dari perangkat mana saja. */
export async function loginOwnerEmail(_: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Isi email dan kata sandi" };
  const user = await db.user.findUnique({ where: { email }, include: { outlet: { select: { id: true } } } });
  if (!user?.passwordHash || !user.active || user.role !== "OWNER" || !(await bcrypt.compare(password, user.passwordHash))) {
    await slow();
    return { error: "Email atau kata sandi salah" };
  }
  // Buka outlet tablet ini bila tablet sudah masuk outlet, selain itu outlet akun Owner.
  const store = await cookies();
  const device = await verifyDevice(store.get(DEVICE_COOKIE)?.value);
  const here = device ? await db.outlet.findUnique({ where: { id: device.outletId }, select: { id: true } }) : null;
  const outletId = here?.id ?? user.outlet.id;
  store.set(SESSION_COOKIE, await signSession({ userId: user.id, outletId, name: user.name, role: "OWNER", via: "email" }), sessionCookieOptions);
  redirect("/dashboard");
}

/** Login outlet: tablet masuk dengan username + password outlet, lalu kasir masuk dengan PIN. */
export async function loginOutlet(_: LoginState, form: FormData): Promise<LoginState> {
  const username = String(form.get("username") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!username || !password) return { error: "Isi username dan password outlet" };
  const outlet = await db.outlet.findUnique({ where: { loginUsername: username } });
  if (!outlet?.loginPasswordHash || !(await bcrypt.compare(password, outlet.loginPasswordHash))) {
    await slow();
    return { error: "Username atau password outlet salah" };
  }
  (await cookies()).set(DEVICE_COOKIE, await signDevice({ outletId: outlet.id, v: outlet.loginVersion }), deviceCookieOptions);
  redirect("/login");
}

/** Keluarkan tablet ini dari outlet (dan dari sesi kasir). */
export async function leaveOutlet() {
  await markSignedOut();
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  store.delete(DEVICE_COOKIE);
  redirect("/login");
}

export async function logout() {
  await markSignedOut();
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
