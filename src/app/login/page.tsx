import Image from "next/image";
import { InstallApp } from "@/components/install-app";
import { db } from "@/lib/db";
import { LoginForm } from "./login-form";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const outlets = await db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, brand: true, tagline: true } });
  const brand = outlets[0]?.brand ?? "Seblak Jagoan";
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
        <LoginForm outlets={outlets.map((o) => ({ id: o.id, name: o.name }))} />
      </div>
      <div className="lfoot">Copyright {new Date().getFullYear()} · {brand}</div>
    </div>
  );
}
