import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { userOutletIds } from "@/lib/pin";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const outlet = await db.outlet.findUnique({ where: { id: session.outletId } });
  // Outlet yang bisa dibuka akun ini: Admin semua outlet, kasir outlet asal + outlet tambahan.
  const home = session.role === "OWNER" ? null : await db.user.findUnique({ where: { id: session.userId }, select: { outletId: true } });
  const outlets = await db.outlet.findMany({
    where: home ? { id: { in: await userOutletIds(session.userId, home.outletId) } } : {},
    select: { id: true, name: true },
    orderBy: { name: "asc" },
  });
  return (
    <AppShell
      user={{ name: session.name, role: session.role }}
      outlet={{ id: session.outletId, name: outlet?.name ?? "", brand: outlet?.brand ?? "" }}
      outlets={outlets}
      lockMinutes={outlet?.autoLockMinutes ?? 5}
      canHideProducts={session.role === "OWNER" || !!outlet?.kasirCanHideProducts}
      canAddProducts={!!outlet?.kasirCanAddProducts}
    >
      {children}
    </AppShell>
  );
}
