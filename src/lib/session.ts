import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "jpos_session";
const MAX_AGE_SECONDS = 60 * 60 * 14; // satu hari kerja

export type Session = {
  userId: string;
  outletId: string;
  name: string;
  role: "OWNER" | "KASIR";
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
    const { userId, outletId, name, role } = payload as Partial<Session>;
    if (!userId || !outletId || !name || (role !== "OWNER" && role !== "KASIR")) return null;
    return { userId, outletId, name, role };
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
