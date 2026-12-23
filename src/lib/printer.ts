"use client";

/**
 * Cetak ke printer thermal Bluetooth langsung dari Chrome (Web Bluetooth), tanpa aplikasi RawBT.
 * Web Bluetooth hanya bisa memakai Bluetooth Low Energy (BLE); printer yang hanya Bluetooth klasik tetap
 * lewat RawBT. Pengaturan disimpan per tablet (localStorage), karena tiap tablet punya printernya sendiri.
 */

import type { ReceiptLogo } from "./logo";
import { escpos, rawbtBytesUrl } from "./receipt";

export type PrintMode = "bluetooth" | "rawbt";
export type PrinterSettings = {
  mode: PrintMode;
  autoReceipt: boolean;
  autoKitchen: boolean;
  /** Buka laci kas (cash drawer) yang tersambung ke printer saat struk transaksi baru dicetak. */
  openDrawer: boolean;
  deviceId?: string;
  deviceName?: string;
};

const KEY = "jpos.printer";
const DEFAULTS: PrinterSettings = { mode: "bluetooth", autoReceipt: true, autoKitchen: false, openDrawer: false };

export function loadPrinterSettings(): PrinterSettings {
  try {
    return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") };
  } catch {
    return DEFAULTS;
  }
}

export function savePrinterSettings(s: PrinterSettings) {
  try {
    localStorage.setItem(KEY, JSON.stringify(s));
  } catch {
    /* penyimpanan diblokir: pengaturan berlaku sampai halaman ditutup */
  }
  window.dispatchEvent(new Event("jpos-printer"));
}

// Tipe minimal Web Bluetooth (tidak ada di lib DOM TypeScript).
type Characteristic = {
  uuid: string;
  properties: { write: boolean; writeWithoutResponse: boolean };
  writeValueWithResponse(v: BufferSource): Promise<void>;
  writeValueWithoutResponse(v: BufferSource): Promise<void>;
};
type Service = { getCharacteristics(): Promise<Characteristic[]> };
type Server = { connected: boolean; getPrimaryServices(): Promise<Service[]> };
type Device = { id: string; name?: string; gatt?: { connected: boolean; connect(): Promise<Server>; disconnect(): void } };
type Bluetooth = {
  requestDevice(o: { acceptAllDevices: boolean; optionalServices: (string | number)[] }): Promise<Device>;
  getDevices?: () => Promise<Device[]>;
};

/** Layanan BLE yang umum dipakai printer thermal 58mm (RPP02, Xprinter, Goojprt, dll). */
const PRINTER_SERVICES: (string | number)[] = [
  0x18f0,
  0xff00,
  0xffe0,
  0xfff0,
  0xae30,
  0xe7e1,
  "e7810a71-73ae-499d-8c15-faa9aef0c3f2",
  "49535343-fe7d-4ae5-8fa9-9fafd205e455",
  "0000ff00-0000-1000-8000-00805f9b34fb",
];

const bt = (): Bluetooth | null => (typeof navigator !== "undefined" && "bluetooth" in navigator ? (navigator as unknown as { bluetooth: Bluetooth }).bluetooth : null);

export const bluetoothSupported = () => !!bt();

let device: Device | null = null;
let channel: Characteristic | null = null;

export class NeedPairing extends Error {
  constructor() {
    super("Printer belum terhubung. Tekan Hubungkan Printer.");
  }
}

function withTimeout<T>(p: Promise<T>, ms: number, msg: string): Promise<T> {
  return Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(msg)), ms))]);
}

async function openChannel(d: Device): Promise<Characteristic> {
  if (!d.gatt) throw new Error("Perangkat ini bukan printer Bluetooth");
  const server = await withTimeout(d.gatt.connect(), 12000, "Printer tidak menjawab. Pastikan printer menyala dan dekat tablet.");
  for (const s of await server.getPrimaryServices()) {
    const chars = await s.getCharacteristics().catch(() => [] as Characteristic[]);
    const c = chars.find((x) => x.properties.writeWithoutResponse) ?? chars.find((x) => x.properties.write);
    if (c) return c;
  }
  d.gatt.disconnect();
  throw new Error("Printer tidak menyediakan jalur cetak BLE. Pakai mode RawBT untuk printer ini.");
}

/** Pilih printer dari daftar Bluetooth (harus dari ketukan tombol). */
export async function pairPrinter(): Promise<string> {
  const b = bt();
  if (!b) throw new Error("Browser ini tidak mendukung Bluetooth. Pakai Chrome di Android, atau mode RawBT.");
  const d = await b.requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES });
  channel = await openChannel(d);
  device = d;
  const s = loadPrinterSettings();
  savePrinterSettings({ ...s, deviceId: d.id, deviceName: d.name ?? "Printer" });
  return d.name ?? "Printer";
}

export function forgetPrinter() {
  device?.gatt?.disconnect();
  device = null;
  channel = null;
  savePrinterSettings({ ...loadPrinterSettings(), deviceId: undefined, deviceName: undefined });
}

export const printerConnected = () => !!(device?.gatt?.connected && channel);

/** Sambung lagi ke printer yang sudah dipilih, tanpa jendela pilih perangkat bila browser mengizinkan. */
async function ensureChannel(): Promise<Characteristic> {
  if (device?.gatt?.connected && channel) return channel;
  if (device) {
    channel = await openChannel(device);
    return channel;
  }
  const { deviceId } = loadPrinterSettings();
  const known = deviceId && bt()?.getDevices ? (await bt()!.getDevices!()).find((d) => d.id === deviceId) : undefined;
  if (!known) throw new NeedPairing();
  channel = await openChannel(known);
  device = known;
  return channel;
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function sendBle(bytes: Uint8Array) {
  const c = await ensureChannel();
  // Potongan kecil agar muat di paket BLE printer murah; jeda singkat supaya buffer printer tidak penuh.
  const size = 100;
  for (let i = 0; i < bytes.length; i += size) {
    const part = bytes.slice(i, i + size);
    if (c.properties.writeWithoutResponse) await c.writeValueWithoutResponse(part);
    else await c.writeValueWithResponse(part);
    await sleep(25);
  }
}

/** ESC p 0 25 250: pulsa ke pin laci kas (port RJ11/DK printer), membuka laci yang tersambung. */
export const DRAWER_PULSE = Uint8Array.from([0x1b, 0x40, 0x1b, 0x70, 0x00, 0x19, 0xfa]);

/** Buka laci kas saja, tanpa mencetak. */
export async function openCashDrawer(mode = loadPrinterSettings().mode) {
  if (mode === "rawbt") {
    window.location.href = rawbtBytesUrl(DRAWER_PULSE);
    return;
  }
  await sendBle(DRAWER_PULSE);
}

/**
 * Cetak satu atau beberapa teks (misal struk lalu dapur), masing-masing dipotong sendiri. `logo` dicetak di
 * atas teks pertama saja (struk), bukan di cetakan dapur.
 */
export async function printTexts(texts: string[], logo?: ReceiptLogo | null, mode = loadPrinterSettings().mode, drawer = false) {
  const parts = [...(drawer ? [DRAWER_PULSE] : []), ...texts.map((t, i) => escpos(t, i === 0 ? logo : null))];
  const bytes = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  parts.reduce((at, p) => (bytes.set(p, at), at + p.length), 0);
  if (mode === "rawbt") {
    window.location.href = rawbtBytesUrl(bytes);
    return;
  }
  await sendBle(bytes);
}
