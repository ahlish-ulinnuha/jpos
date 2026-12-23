import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { AppShell } from "@/components/app-shell";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  const outlet = await db.outlet.findUnique({ where: { id: session.outletId } });
  return (
    <AppShell
      user={{ name: session.name, role: session.role }}
      outlet={{ name: outlet?.name ?? "", brand: outlet?.brand ?? "" }}
      lockMinutes={outlet?.autoLockMinutes ?? 5}
      canHideProducts={session.role === "OWNER" || !!outlet?.kasirCanHideProducts}
      canAddProducts={!!outlet?.kasirCanAddProducts}
    >
      {children}
    </AppShell>
  );
}
