import Image from "next/image";
import { InstallApp } from "@/components/install-app";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { DEVICE_COOKIE, deviceAllowed, verifyDevice } from "@/lib/session";
import { LoginForm } from "./login-form";
import { OutletLoginForm } from "./outlet-login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ outlet?: string }> }) {
  const sp = await searchParams;
  const all = await db.outlet.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true, brand: true, tagline: true, loginPasswordHash: true, loginVersion: true },
  });
  const device = await verifyDevice((await cookies()).get(DEVICE_COOKIE)?.value);
  // Tablet yang sudah masuk outlet hanya melihat outlet itu. Tanpa login outlet, hanya outlet yang tidak mewajibkannya.
  const mine = all.find((o) => o.loginPasswordHash && deviceAllowed(o, device));
  const outlets = mine ? [mine] : all.filter((o) => !o.loginPasswordHash);
  const anyOutletLogin = all.some((o) => o.loginPasswordHash);
  // Tanpa outlet terbuka di tablet ini: langsung login outlet, atau bila diminta lewat tautan.
  const needOutletLogin = !mine && anyOutletLogin && (outlets.length === 0 || sp.outlet === "1");
  const brand = (mine ?? all[0])?.brand ?? "Seblak Jagoan";
  return (
    <div className="login">
      <svg className="blob" style={{ right: -40, top: 60, width: 200, height: 200 }} viewBox="0 0 200 200" aria-hidden="true">
        <path d="M60 30c40-30 70 10 85 40s50 30 40 70-60 40-90 10-80-80-35-120z" />
      </svg>
      <svg className="blob" style={{ left: -60, bottom: -40, width: 200, height: 200 }} viewBox="0 0 200 200" aria-hidden="true">
        <path d="M30 170c-20-40 20-90 60-100s70 30 40 70-80 70-100 30z" />
      </svg>
      <div className="lhero">
        <span className="pill">JPOS</span>
        <h1>Jualan Lebih Cepat, Pelanggan Makin Puas</h1>
        <p>Kasir {brand} dalam satu layar yang cepat, mudah, dan real time.</p>
        <Image className="lg" src="/logo.png" alt={brand} width={150} height={150} priority />
        <InstallApp className="install" />
      </div>
      <div className="lpad">
        {needOutletLogin ? (
          <OutletLoginForm canGoBack={outlets.length > 0} />
        ) : (
          <LoginForm outlets={outlets.map((o) => ({ id: o.id, name: o.name }))} signedIn={!!mine} outletLoginLink={!mine && anyOutletLogin} />
        )}
      </div>
      <div className="lfoot">Copyright {new Date().getFullYear()} · {brand}</div>
    </div>
  );
}
