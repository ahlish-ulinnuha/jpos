import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "jpos_session";
const MAX_AGE_SECONDS = 60 * 60 * 14; // satu hari kerja

export type Session = {
  userId: string;
  outletId: string;
  name: string;
  role: "OWNER" | "KASIR";
  /** "email": Owner masuk dengan email + kata sandi, jadi tidak terikat login outlet tablet. */
  via?: "email";
};

function key(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("AUTH_SECRET belum diisi atau kurang dari 32 karakter");
  }
  return new TextEncoder().encode(secret);
}

export async function signSession(session: Session): Promise<string> {
  return new SignJWT(session)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SECONDS}s`)
    .sign(key());
}

export async function verifySession(token: string | undefined): Promise<Session | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const { userId, outletId, name, role, via } = payload as Partial<Session>;
    if (!userId || !outletId || !name || (role !== "OWNER" && role !== "KASIR")) return null;
    return { userId, outletId, name, role, ...(via === "email" && role === "OWNER" ? { via } : {}) };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE_SECONDS,
};

/** Tablet yang sudah masuk ke outlet (login outlet), terpisah dari sesi kasir dan berlaku lama. */
export const DEVICE_COOKIE = "jpos_outlet";
const DEVICE_MAX_AGE = 60 * 60 * 24 * 365;

export type DeviceToken = { outletId: string; v: number };

export async function signDevice(d: DeviceToken): Promise<string> {
  return new SignJWT(d).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${DEVICE_MAX_AGE}s`).sign(key());
}

export async function verifyDevice(token: string | undefined): Promise<DeviceToken | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    const { outletId, v } = payload as Partial<DeviceToken>;
    return typeof outletId === "string" && typeof v === "number" ? { outletId, v } : null;
  } catch {
    return null;
  }
}

export const deviceCookieOptions = { ...sessionCookieOptions, maxAge: DEVICE_MAX_AGE };

/** Outlet ini wajib login outlet, dan tablet ini sudah masuk dengan password yang masih berlaku? */
export function deviceAllowed(
  outlet: { id: string; loginPasswordHash: string | null; loginVersion: number },
  device: DeviceToken | null,
): boolean {
  if (!outlet.loginPasswordHash) return true;
  return !!device && device.outletId === outlet.id && device.v === outlet.loginVersion;
}
