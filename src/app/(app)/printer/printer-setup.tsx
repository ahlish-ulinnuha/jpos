"use client";

import { useEffect, useState } from "react";
import { useToast } from "@/components/toast";
import { bluetoothSupported, forgetPrinter, openCashDrawer, loadPrinterSettings, pairPrinter, printerConnected, printTexts, savePrinterSettings, type PrinterSettings } from "@/lib/printer";
import { RECEIPT_WIDTH } from "@/lib/receipt";

const TEST = ["TES PRINTER JPOS", "-".repeat(RECEIPT_WIDTH), "Printer siap dipakai.", new Date().toLocaleString("id-ID")].join("\n");

export function PrinterSetup() {
  const toast = useToast();
  const [s, setS] = useState<PrinterSettings | null>(null);
  const [connected, setConnected] = useState(false);
  const [supported, setSupported] = useState(true);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setS(loadPrinterSettings());
    setSupported(bluetoothSupported());
    setConnected(printerConnected());
  }, []);

  if (!s) return null;

  function update(patch: Partial<PrinterSettings>) {
    const next = { ...s!, ...patch };
    savePrinterSettings(next);
    setS(next);
  }

  async function pair() {
    setBusy(true);
    try {
      const name = await pairPrinter();
      setS(loadPrinterSettings());
      setConnected(true);
      toast(`Terhubung ke ${name}`);
    } catch (e) {
      if (e instanceof Error && e.name !== "NotFoundError") toast(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function test() {
    setBusy(true);
    try {
      await printTexts([TEST]);
      setConnected(printerConnected());
      if (s!.mode === "bluetooth") toast("Tes cetak terkirim");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Gagal mencetak");
    } finally {
      setBusy(false);
    }
  }

  const bt = s.mode === "bluetooth";
  return (
    <div className="form" style={{ gridTemplateColumns: "1fr" }}>
      <label>
        Cara mencetak
        <select value={s.mode} onChange={(e) => update({ mode: e.target.value as PrinterSettings["mode"] })}>
          <option value="bluetooth">Langsung ke printer Bluetooth (tanpa aplikasi lain)</option>
          <option value="rawbt">Lewat aplikasi RawBT</option>
        </select>
        <small>
          {bt
            ? "Pakai Chrome di Android dan nyalakan Bluetooth serta Lokasi. Hanya printer yang mendukung Bluetooth Low Energy (BLE) yang muncul di daftar. Bila printer tidak muncul, pilih mode RawBT."
            : "Setiap cetak membuka aplikasi RawBT, lalu RawBT mencetak ke printer yang dipilih di aplikasinya."}
        </small>
      </label>

      {bt && (
        <div className="printer-box">
          <div>
            <b>{s.deviceName ?? "Belum ada printer"}</b>
            <small>{!supported ? "Browser ini tidak mendukung Bluetooth" : connected ? "Terhubung" : s.deviceName ? "Belum tersambung, akan disambungkan saat mencetak" : "Tekan Hubungkan Printer lalu pilih printernya (misal RPP02)"}</small>
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" className="btn primary" onClick={pair} disabled={busy || !supported}>
              {s.deviceName ? "Ganti Printer" : "Hubungkan Printer"}
            </button>
            {s.deviceName && (
              <button
                type="button"
                className="btn ghost"
                onClick={() => {
                  forgetPrinter();
                  setS(loadPrinterSettings());
                  setConnected(false);
                }}
              >
                Lupakan
              </button>
            )}
          </div>
        </div>
      )}

      <label className="check">
        <input type="checkbox" checked={s.autoReceipt} onChange={(e) => update({ autoReceipt: e.target.checked })} /> Cetak struk otomatis setelah bayar
      </label>
      <label className="check">
        <input type="checkbox" checked={s.autoKitchen} onChange={(e) => update({ autoKitchen: e.target.checked })} /> Cetak dapur otomatis setelah bayar
      </label>
      <label className="check">
        <input type="checkbox" checked={s.openDrawer} onChange={(e) => update({ openDrawer: e.target.checked })} /> Buka laci kas saat struk transaksi dicetak
      </label>
      <div className="note" style={{ textAlign: "left" }}>
        Laci kas harus tersambung ke port laci (RJ11/DK) di printer. Laci terbuka sekali per transaksi, bersama cetakan pertama setelah bayar; tombol Buka Laci di layar struk untuk membuka lagi. Cetak ulang dari Penjualan tidak membuka laci.
      </div>
      <div className="note" style={{ textAlign: "left" }}>
        Tombol Cetak Struk dan Cetak Dapur tetap ada di layar struk untuk cetak ulang. Bila tablet dimuat ulang, Chrome bisa meminta printer dipilih lagi sekali: tekan Hubungkan Printer di layar struk.
      </div>
      <div className="actions">
        <button type="button" className="btn ghost" onClick={test} disabled={busy}>
          Tes Cetak
        </button>
        {s.openDrawer && (
          <button
            type="button"
            className="btn ghost"
            disabled={busy}
            onClick={() => void openCashDrawer().catch((e) => toast(e instanceof Error ? e.message : "Gagal membuka laci"))}
          >
            Tes Buka Laci
          </button>
        )}
      </div>
    </div>
  );
}
