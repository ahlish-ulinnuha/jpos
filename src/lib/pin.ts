import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { db } from "./db";
import { WEAK_PINS } from "./user-form";

/** Outlet tempat akun bisa login dengan PIN: outlet asal + outlet tambahan (kasir multi outlet). */
export async function userOutletIds(userId: string, homeOutletId: string): Promise<string[]> {
  const extra = await db.userOutlet.findMany({ where: { userId }, select: { outletId: true } });
  return [homeOutletId, ...extra.map((e) => e.outletId)];
}

/** Akun aktif yang bisa login di salah satu outlet ini (Admin bisa di semua outlet). */
export function canLoginAt(outletIds: string[]) {
  return { OR: [{ outletId: { in: outletIds } }, { role: "OWNER" as const }, { extraOutlets: { some: { outletId: { in: outletIds } } } }] };
}

/**
 * PIN dipakai untuk mengenali kasir saat login, jadi tidak boleh sama dengan PIN akun aktif lain yang bisa
 * masuk di outlet yang sama. Admin bisa masuk di semua outlet, jadi PIN Admin dibandingkan dengan semua akun;
 * kasir dibandingkan dengan akun yang bisa masuk di salah satu outletnya (outlet asal + tambahan).
 */
export async function pinTaken(outletIds: string[], role: "OWNER" | "KASIR", pin: string, exceptId: string | null) {
  const others = await db.user.findMany({
    where: { active: true, NOT: exceptId ? { id: exceptId } : undefined, ...(role === "OWNER" ? {} : canLoginAt(outletIds)) },
  });
  for (const u of others) if (await bcrypt.compare(pin, u.pinHash)) return true;
  return false;
}

/** PIN acak 6 angka yang tidak termasuk PIN mudah ditebak. */
export function randomPin(): string {
  for (;;) {
    const pin = String(randomInt(0, 1_000_000)).padStart(6, "0");
    if (!WEAK_PINS.has(pin)) return pin;
  }
}
