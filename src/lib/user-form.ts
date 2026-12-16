import { CODE_RE, normCode } from "./order-number";

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

export type UserInput = { name: string; code: string; role: "OWNER" | "KASIR"; active: boolean; pin: string | null; email: string | null; password: string | null };

export const MIN_PASSWORD = 8;

/** PIN yang terlalu mudah ditebak. */
export const WEAK_PINS = new Set(["000000", "111111", "222222", "333333", "444444", "555555", "666666", "777777", "888888", "999999", "123456", "654321", "012345", "123123"]);

/** Data form akun kasir. PIN wajib untuk akun baru; kosong saat ubah = PIN lama tetap. */
export function parseUserForm(f: FormData, isNew: boolean): Parsed<UserInput> {
  const name = String(f.get("name") ?? "").trim().slice(0, 40);
  const code = normCode(f.get("code"));
  const pin = String(f.get("pin") ?? "").trim();
  const role = f.get("role") === "OWNER" ? "OWNER" : "KASIR";
  const active = f.get("active") === "on";
  // Email + kata sandi hanya untuk Owner; kosongkan email = login email dimatikan.
  const email = role === "OWNER" ? String(f.get("email") ?? "").trim().toLowerCase().slice(0, 120) : "";
  const password = role === "OWNER" ? String(f.get("password") ?? "") : "";
  if (!name) return { ok: false, error: "Isi nama kasir" };
  if (!CODE_RE.test(code)) return { ok: false, error: "Kode kasir harus 2 huruf/angka, contoh K2" };
  if (pin && !/^\d{6}$/.test(pin)) return { ok: false, error: "PIN harus 6 angka" };
  if (isNew && !pin) return { ok: false, error: "Isi PIN 6 angka untuk akun baru" };
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Format email belum benar" };
  if (password && !email) return { ok: false, error: "Isi email untuk login dengan kata sandi" };
  if (password && password.length < MIN_PASSWORD) return { ok: false, error: `Kata sandi minimal ${MIN_PASSWORD} karakter` };
  if (password.length > 72) return { ok: false, error: "Kata sandi maksimal 72 karakter" };
  return { ok: true, data: { name, code, role, active: isNew ? true : active, pin: pin || null, email: email || null, password: password || null } };
}
