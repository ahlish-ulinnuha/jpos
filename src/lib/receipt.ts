import { num, rp } from "./money";

export type ReceiptData = {
  brand: string;
  outlet: string;
  tagline?: string | null;
  /** Baris kepala struk dari Pengaturan. Kosong = brand, outlet, tagline. */
  header?: string[];
  /** Baris kaki struk dari Pengaturan. Kosong = "Terima kasih!". */
  footer?: string[];
  number: string;
  date: string;
  cashier: string;
  orderType: string;
  customer?: string | null;
  kuah?: string | null;
  rasa?: string | null;
  level?: string | null;
  note?: string | null;
  /** `section` diisi untuk kategori yang dicetak di bagian sendiri (misal Minuman). */
  lines: { name: string; qty: number; price: number; section?: string | null }[];
  total: number;
  payments: { method: string; amount: number }[];
  change: number;
  /** Struk pakai huruf kecil (Font B, 42 kolom) agar hemat kertas. */
  small?: boolean;
  /** Cetakan dapur pakai huruf kecil. */
  kitchenSmall?: boolean;
};

export const RECEIPT_WIDTH = 32; // karakter per baris untuk kertas 58mm, huruf normal (Font A)
export const RECEIPT_WIDTH_SMALL = 42; // huruf kecil (Font B 9x17 titik), 384 titik / 9 = 42 kolom

export const widthFor = (small?: boolean) => (small ? RECEIPT_WIDTH_SMALL : RECEIPT_WIDTH);

function row(left: string, right = "", width = RECEIPT_WIDTH): string {
  const l = left.slice(0, Math.max(0, width - right.length - 1));
  return l + " ".repeat(Math.max(1, width - l.length - right.length)) + right;
}

function center(s: string, width = RECEIPT_WIDTH): string {
  const t = s.slice(0, width);
  return " ".repeat(Math.floor((width - t.length) / 2)) + t;
}

function wrap(s: string, width = RECEIPT_WIDTH): string[] {
  const out: string[] = [];
  let line = "";
  for (const w of s.split(/\s+/)) {
    if ((line + " " + w).trim().length > width) {
      if (line) out.push(line);
      line = w.slice(0, width);
    } else line = (line + " " + w).trim();
  }
  if (line) out.push(line);
  return out;
}

/** "Nama pelanggan - Jenis order", atau jenis order saja bila tanpa nama. */
function orderLabel(r: ReceiptData): string {
  return [r.customer?.trim(), r.orderType].filter(Boolean).join(" - ");
}

/**
 * Racikan dalam satu baris: "Rasa - Kuah - Level". Bila lebih dari 32 kolom, spasi di sekitar
 * tanda "-" dibuang agar tetap muat; baru dipecah ke baris berikut bila masih terlalu panjang.
 */
function racikLines(r: ReceiptData, w: number): string[] {
  const parts = [r.rasa, r.kuah, r.level].filter((x): x is string => !!x);
  if (!parts.length) return [];
  const spaced = parts.join(" - ");
  const line = spaced.length <= w ? spaced : parts.join("-");
  return [...wrap(line, w), ""];
}

/** Item campur lebih dulu, lalu tiap bagian sendiri dengan judul rata kiri huruf besar. */
function eachSection(r: ReceiptData, out: string[], item: (l: ReceiptData["lines"][number]) => void) {
  r.lines.filter((l) => !l.section).forEach(item);
  const sections = [...new Set(r.lines.map((l) => l.section).filter((s): s is string => !!s))];
  for (const s of sections) {
    out.push("", s.toUpperCase());
    r.lines.filter((l) => l.section === s).forEach(item);
  }
}

/** Cetakan dapur: tanpa harga dan kaki, hanya jumlah dan nama produk, tetap dibagi per bagian. */
export function kitchenText(r: ReceiptData): string {
  const w = widthFor(r.kitchenSmall);
  const dash = "-".repeat(w);
  const lines = [center("DAPUR", w), dash, row(r.number, r.date, w), ...wrap(orderLabel(r), w), dash];
  lines.push(...racikLines(r, w));
  eachSection(r, lines, (l) => {
    const [first, ...rest] = wrap(l.name, w - 5);
    lines.push(`${`${l.qty}x`.padEnd(4)} ${first ?? ""}`, ...rest.map((x) => `     ${x}`));
  });
  if (r.note) lines.push(dash, ...wrap(`Catatan: ${r.note}`, w));
  return lines.join("\n");
}

/** Teks struk polos (32 kolom, atau 42 kolom bila huruf kecil), untuk pratinjau dan dicetak lewat RawBT. */
export function receiptText(r: ReceiptData): string {
  const w = widthFor(r.small);
  const dash = "-".repeat(w);
  const header = r.header?.length ? r.header : [r.brand.toUpperCase(), r.outlet, ...(r.tagline ? [r.tagline] : [])];
  const footer = r.footer?.length ? r.footer : ["Terima kasih!"];
  const lines = [
    ...header.flatMap((h) => (h.trim() ? wrap(h, w).map((x) => center(x, w)) : [""])),
    dash,
    row(r.number, r.date, w),
    row(orderLabel(r), r.cashier, w),
    dash,
  ];
  lines.push(...racikLines(r, w));
  eachSection(r, lines, (l) => {
    // "2x Nama Produk" dengan total harga di kanan; nama panjang lanjut di baris berikut.
    const total = num(l.qty * l.price);
    const qty = `${l.qty}x `;
    const [first, ...rest] = wrap(l.name, w - qty.length - total.length - 1);
    lines.push(row(qty + (first ?? ""), total, w));
    const indent = " ".repeat(qty.length);
    for (const part of rest) lines.push(...wrap(part, w - qty.length).map((x) => indent + x));
  });
  lines.push(dash, row("TOTAL", rp(r.total), w));
  for (const p of r.payments) lines.push(row(p.method, rp(p.amount), w));
  lines.push(row("KEMBALIAN", rp(r.change), w));
  if (r.note) lines.push(dash, ...wrap(`Catatan: ${r.note}`, w));
  lines.push(dash, ...footer.flatMap((f) => (f.trim() ? wrap(f, w).map((x) => center(x, w)) : [""])));
  return lines.join("\n");
}

const ascii = (s: string) =>
  Array.from(s.replace(/\r/g, ""), (c) => {
    const code = c.charCodeAt(0);
    return code === 10 || (code >= 32 && code < 127) ? code : 63;
  });

/**
 * Ubah teks struk menjadi perintah ESC/POS (init, teks, feed, potong). Karakter non-ASCII diganti "?".
 * Huruf kecil: Font B (ESC M 1) dengan jarak baris 20 titik (ESC 3 20), lalu kembali normal untuk feed akhir
 * agar kertas tetap keluar cukup panjang untuk disobek.
 */
export function escpos(text: string, small = false): Uint8Array {
  const start = small ? [0x1b, 0x4d, 0x01, 0x1b, 0x33, 20] : [];
  const end = small ? [0x1b, 0x4d, 0x00, 0x1b, 0x32] : [];
  return Uint8Array.from([0x1b, 0x40, ...start, ...ascii(text + "\n"), ...end, ...ascii("\n\n"), 0x1d, 0x56, 0x42, 0x00]);
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

/** Tautan intent Android yang membuka aplikasi RawBT dan langsung mencetak ke printer Bluetooth. */
export function rawbtUrl(text: string, small = false): string {
  return `intent:base64,${toBase64(escpos(text, small))}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
