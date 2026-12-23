"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ReceiptLogo } from "@/lib/logo";
import { loadPrinterSettings, NeedPairing, openCashDrawer, pairPrinter, printTexts, type PrinterSettings } from "@/lib/printer";
import { useToast } from "./toast";

/**
 * Tombol Cetak Struk / Cetak Dapur. Mencetak langsung ke printer Bluetooth (atau lewat RawBT bila dipilih
 * di halaman Printer). `auto` mencetak sendiri sekali saat tampil, sesuai pengaturan cetak otomatis.
 */
export function PrintButtons({
  receipt,
  kitchen,
  auto = false,
  receiptLabel = "Cetak Struk",
  logo,
  autoAlways = false,
  drawer = false,
}: {
  receipt: string;
  kitchen?: string;
  auto?: boolean;
  receiptLabel?: string;
  /** Logo di atas struk (dari Pengaturan); tidak dicetak di cetakan dapur. */
  logo?: ReceiptLogo | null;
  /** Cetak `receipt` sekali saat tampil, tanpa melihat pengaturan cetak otomatis (misal laporan tutup kasir). */
  autoAlways?: boolean;
  /** Layar struk transaksi baru: laci kas dibuka sekali bersama cetakan pertama, bila diaktifkan di Printer & Tablet. */
  drawer?: boolean;
}) {
  const toast = useToast();
  const [settings, setSettings] = useState<PrinterSettings | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<{ texts: string[]; withLogo: boolean } | null>(null);
  const autoDone = useRef(false);
  const drawerDone = useRef(false);

  async function run(texts: string[], label: string, withLogo: boolean) {
    setBusy(true);
    try {
      const pulse = drawer && !drawerDone.current && loadPrinterSettings().openDrawer;
      await printTexts(texts, withLogo ? logo : null, undefined, pulse);
      if (pulse) drawerDone.current = true;
      setPending(null);
      if (loadPrinterSettings().mode === "bluetooth") toast(`${label} dicetak`);
    } catch (e) {
      if (e instanceof NeedPairing) setPending({ texts, withLogo });
      toast(e instanceof Error ? e.message : "Gagal mencetak");
    } finally {
      setBusy(false);
    }
  }

  async function pairAndPrint() {
    setBusy(true);
    try {
      const name = await pairPrinter();
      toast(`Terhubung ke ${name}`);
    } catch (e) {
      setBusy(false);
      // Jendela pilih printer ditutup tanpa memilih: diam saja.
      if (e instanceof Error && e.name !== "NotFoundError") toast(e.message);
      return;
    }
    setBusy(false);
    if (pending) await run(pending.texts, "Struk", pending.withLogo);
  }

  useEffect(() => {
    const s = loadPrinterSettings();
    setSettings(s);
    if ((!auto && !autoAlways) || autoDone.current) return;
    autoDone.current = true;
    if (autoAlways) return void run([receipt], "Laporan", true);
    const texts = [...(s.autoReceipt ? [receipt] : []), ...(s.autoKitchen && kitchen ? [kitchen] : [])];
    if (texts.length) void run(texts, "Struk", s.autoReceipt);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const rawbt = settings?.mode === "rawbt";
  return (
    <>
      <div className="btns">
        {pending ? (
          <button className="btn primary" onClick={pairAndPrint} disabled={busy}>
            Hubungkan Printer
          </button>
        ) : (
          <button className="btn primary" onClick={() => run([receipt], "Struk", true)} disabled={busy}>
            {busy ? "Mencetak…" : receiptLabel}
          </button>
        )}
        {drawer && settings?.openDrawer && (
          <button
            className="btn ghost"
            disabled={busy}
            onClick={() =>
              void openCashDrawer().catch((e) => {
                if (e instanceof NeedPairing) setPending({ texts: [], withLogo: false });
                toast(e instanceof Error ? e.message : "Gagal membuka laci");
              })
            }
          >
            Buka Laci
          </button>
        )}
        {kitchen && (
          <button className="btn ghost" onClick={() => run([kitchen], "Cetakan dapur", false)} disabled={busy}>
            Cetak Dapur
          </button>
        )}
      </div>
      <div className="note">
        {rawbt ? "Dicetak lewat aplikasi RawBT." : `Dicetak langsung ke printer Bluetooth${settings?.deviceName ? ` ${settings.deviceName}` : ""}.`}{" "}
        <Link href="/printer">Pengaturan printer</Link>
      </div>
    </>
  );
}
