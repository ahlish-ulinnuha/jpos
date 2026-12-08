"use server";

import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

export type LoginState = { error?: string };

export async function loginWithPin(outletId: string, pin: string): Promise<LoginState> {
  if (!/^\d{6}$/.test(pin)) return { error: "PIN harus 6 angka" };
  const users = await db.user.findMany({ where: { outletId, active: true } });
  for (const user of users) {
    if (await bcrypt.compare(pin, user.pinHash)) {
      const token = await signSession({ userId: user.id, outletId, name: user.name, role: user.role });
      (await cookies()).set(SESSION_COOKIE, token, sessionCookieOptions);
      redirect("/kasir");
    }
  }
  // Jeda singkat agar tebakan PIN beruntun lebih lambat.
  await new Promise((r) => setTimeout(r, 400));
  return { error: "PIN salah, coba lagi" };
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}
