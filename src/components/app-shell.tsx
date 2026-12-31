"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { logout } from "@/app/login/actions";
import { InstallApp } from "./install-app";
import { OutletSwitch } from "./outlet-switch";
import { ToastProvider } from "./toast";

const MENU: { href: string; label: string; ready: boolean; owner?: boolean; hide?: boolean; kasirAdd?: boolean }[] = [
  { href: "/kasir", label: "Kasir", ready: true },
  { href: "/shift", label: "Buka/Tutup Kasir", ready: true },
  { href: "/penjualan", label: "Penjualan", ready: true },
  { href: "/pelanggan", label: "Pelanggan", ready: true },
  { href: "/pelanggan/poin", label: "Update Poin majoo", ready: true, owner: true },
  { href: "/produk/majoo", label: "Bandingkan Produk majoo", ready: true, owner: true },
  { href: "/printer", label: "Printer & Tablet", ready: true },
  { href: "/pin", label: "Ganti PIN", ready: true },
  { href: "/tampil-produk", label: "Tampil Produk", ready: true, hide: true },
  { href: "/foto-produk", label: "Foto Produk", ready: true },
  { href: "/produk/baru", label: "Tambah Produk", ready: true, kasirAdd: true },
  { href: "/dashboard", label: "Dashboard", ready: true, owner: true },
  { href: "/laporan", label: "Laporan", ready: true, owner: true },
  { href: "/laporan/produk", label: "Penjualan Produk", ready: true, owner: true },
  { href: "/produk", label: "Produk", ready: true, owner: true },
  { href: "/kategori", label: "Kategori", ready: true, owner: true },
  { href: "/promo", label: "Promo", ready: true, owner: true },
  { href: "/racikan", label: "Pilihan Racikan", ready: true, owner: true },
  { href: "/inventori", label: "Inventori", ready: true, owner: true },
  { href: "/outlet", label: "Outlet", ready: true, owner: true },
  { href: "/akun", label: "Akun Kasir", ready: true, owner: true },
  { href: "/pengaturan", label: "Pengaturan", ready: true, owner: true },
];

export function AppShell({
  user,
  outlet,
  lockMinutes,
  canHideProducts = false,
  canAddProducts = false,
  outlets = [],
  children,
}: {
  user: { name: string; role: string };
  outlet: { id: string; name: string; brand: string };
  /** Outlet yang bisa dibuka akun ini, untuk pilihan ganti outlet di header. */
  outlets?: { id: string; name: string }[];
  /** Kunci layar setelah sekian menit tidak disentuh; 0 = tidak pernah. */
  lockMinutes: number;
  /** Boleh membuka Tampil Produk (Owner, atau Kasir bila diizinkan). */
  canHideProducts?: boolean;
  /** Kasir yang diizinkan menambah produk melihat menu Tambah Produk (Admin memakai menu Produk). */
  canAddProducts?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [online, setOnline] = useState(true);
  const path = usePathname();

  useAutoLock(lockMinutes);
  const menu = MENU.filter((m) => (!m.owner || user.role === "OWNER") && (!m.hide || canHideProducts) && (!m.kasirAdd || (user.role !== "OWNER" && canAddProducts)));
  // Menu yang aktif: alamat terpanjang yang cocok, supaya /pelanggan/poin tidak ikut menyalakan Pelanggan.
  const active = menu
    .filter((m) => path === m.href || path.startsWith(m.href + "/"))
    .reduce<string | null>((a, m) => (!a || m.href.length > a.length ? m.href : a), null);

  useEffect(() => {
    const update = () => setOnline(navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return (
    <ToastProvider>
      <div className="app">
        <header className="top">
          <button className="ham" aria-label="Buka menu" onClick={() => setOpen(true)}>
            ☰
          </button>
          <Image className="logo" src="/logo.png" alt={outlet.brand} width={40} height={40} />
          <div>
            <b>
              {outlet.brand} · {outlet.name}
            </b>
            <small>
              <span className={online ? "on" : "off"}>● {online ? "Online" : "Offline"}</span> · {user.name}
            </small>
          </div>
          <OutletSwitch current={outlet.id} outlets={outlets} />
          <div className="sp" />
          <DaftarOrderButton />
        </header>
        {children}
      </div>
      {open && (
        <>
          <nav className="drawer" aria-label="Menu utama">
            <div className="who">
              <Image src="/logo.png" alt="" width={56} height={56} />
              <b>{outlet.brand}</b>
              <div className="note" style={{ textAlign: "left", padding: 0 }}>
                {outlet.name} · {user.name} ({user.role === "OWNER" ? "Admin" : "Kasir"})
              </div>
            </div>
            {menu.map((m) =>
              m.ready ? (
                <Link key={m.href} href={m.href} className={m.href === active ? "on" : ""} onClick={() => setOpen(false)}>
                  {m.label}
                </Link>
              ) : (
                <button key={m.href} disabled>
                  {m.label}
                  <span className="soon">Segera</span>
                </button>
              ),
            )}
            <div className="sp" />
            <InstallApp />
            <form action={logout}>
              <button type="submit" style={{ width: "100%" }}>
                Keluar Kasir
              </button>
            </form>
          </nav>
          <div className="scrim" onClick={() => setOpen(false)} />
        </>
      )}
    </ToastProvider>
  );
}

export const OPEN_HELD_EVENT = "jpos:daftar-order";

function DaftarOrderButton() {
  const path = usePathname();
  const router = useRouter();
  return (
    <button
      className="tbtn"
      onClick={() => (path.startsWith("/kasir") ? window.dispatchEvent(new Event(OPEN_HELD_EVENT)) : router.push("/kasir?daftar=1"))}
    >
      Daftar Order
    </button>
  );
}

/**
 * Kunci otomatis: bila tablet tidak disentuh selama `minutes` menit, keluar ke layar PIN,
 * supaya kasir berikutnya login dengan PIN-nya sendiri. Shift (Buka Kasir) tetap berjalan.
 */
function useAutoLock(minutes: number) {
  useEffect(() => {
    if (!minutes) return;
    let last = Date.now();
    let locking = false;
    const touch = () => (last = Date.now());
    const check = () => {
      if (locking || Date.now() - last < minutes * 60_000) return;
      locking = true;
      void logout();
    };
    const events = ["pointerdown", "keydown", "touchstart", "wheel"] as const;
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    document.addEventListener("visibilitychange", check);
    const timer = window.setInterval(check, 15_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, touch));
      document.removeEventListener("visibilitychange", check);
      window.clearInterval(timer);
    };
  }, [minutes]);
}
