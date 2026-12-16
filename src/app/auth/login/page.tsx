import Image from "next/image";
import { db } from "@/lib/db";
import { OwnerLoginForm } from "./owner-login-form";

export const dynamic = "force-dynamic";

export default async function OwnerLoginPage() {
  const brand = (await db.outlet.findFirst({ orderBy: { name: "asc" }, select: { brand: true } }))?.brand ?? "Seblak Jagoan";
  return (
    <div className="login">
      <svg className="blob" style={{ right: -40, top: 60, width: 200, height: 200 }} viewBox="0 0 200 200" aria-hidden="true">
        <path d="M60 30c40-30 70 10 85 40s50 30 40 70-60 40-90 10-80-80-35-120z" />
      </svg>
      <svg className="blob" style={{ left: -60, bottom: -40, width: 200, height: 200 }} viewBox="0 0 200 200" aria-hidden="true">
        <path d="M30 170c-20-40 20-90 60-100s70 30 40 70-80 70-100 30z" />
      </svg>
      <div className="lhero">
        <span className="pill">JPOS ADMINISTRATOR</span>
        <h1>Pantau Usaha dari Mana Saja</h1>
        <p>Masuk dengan email untuk mengelola produk, laporan, dan semua outlet {brand}.</p>
        <Image className="lg" src="/logo.png" alt={brand} width={150} height={150} priority />
      </div>
      <div className="lpad">
        <OwnerLoginForm />
      </div>
      <div className="lfoot">Copyright {new Date().getFullYear()} · {brand}</div>
    </div>
  );
}
