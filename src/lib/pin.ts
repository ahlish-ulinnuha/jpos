import bcrypt from "bcryptjs";
import { randomInt } from "node:crypto";
import { db } from "./db";
import { WEAK_PINS } from "./user-form";

/**
 * PIN dipakai untuk mengenali kasir saat login, jadi tidak boleh sama dengan PIN akun aktif lain yang bisa
 * masuk di outlet yang sama. Owner bisa masuk di semua outlet, jadi PIN Owner dibandingkan dengan semua akun.
 */
export async function pinTaken(outletId: string, role: "OWNER" | "KASIR", pin: string, exceptId: string | null) {
  const others = await db.user.findMany({
    where: { active: true, NOT: exceptId ? { id: exceptId } : undefined, ...(role === "OWNER" ? {} : { OR: [{ outletId }, { role: "OWNER" }] }) },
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
