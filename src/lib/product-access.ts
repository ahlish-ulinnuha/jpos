import { redirect } from "next/navigation";
import { requireSession } from "./auth";
import type { Session } from "./session";
import { db } from "./db";

/** Admin selalu boleh; Kasir hanya bila Admin mengizinkan tambah produk di Pengaturan outlet ini. */
export async function canAddProducts(session: Session): Promise<boolean> {
  if (session.role === "OWNER") return true;
  const o = await db.outlet.findUnique({ where: { id: session.outletId }, select: { kasirCanAddProducts: true } });
  return !!o?.kasirCanAddProducts;
}

export async function requireProductAdder(): Promise<Session> {
  const session = await requireSession();
  if (!(await canAddProducts(session))) redirect("/kasir?akses=owner");
  return session;
}
