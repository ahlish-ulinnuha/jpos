import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export async function middleware(req: NextRequest) {
  const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
  const isLogin = req.nextUrl.pathname.startsWith("/login");
  if (!session && !isLogin) return NextResponse.redirect(new URL("/login", req.url));
  if (session && isLogin) return NextResponse.redirect(new URL("/kasir", req.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/|logo.png|icon-|apple-touch-icon.png|manifest.webmanifest|sw.js|favicon.ico).*)"],
};
