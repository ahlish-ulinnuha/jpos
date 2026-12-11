import { num, rp } from "./money";

export type ReceiptData = {
  brand: string;
  outlet: string;
  tagline?: string | null;
  number: string;
  date: string;
  cashier: string;
  orderType: string;
  customer?: string | null;
  kuah?: string | null;
  rasa?: string | null;
  level?: string | null;
  note?: string | null;
  lines: { name: string; qty: number; price: number }[];
  total: number;
  payments: { method: string; amount: number }[];
  change: number;
};

export const RECEIPT_WIDTH = 32; // karakter per baris untuk kertas 58mm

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

/** Teks struk polos 32 kolom, dipakai untuk pratinjau dan dicetak lewat RawBT. */
export function receiptText(r: ReceiptData): string {
  const dash = "-".repeat(RECEIPT_WIDTH);
  const lines = [
    center(r.brand.toUpperCase()),
    center(r.outlet),
    ...(r.tagline ? [center(r.tagline)] : []),
    dash,
    r.number,
    row(r.date, r.cashier),
    row(r.orderType, r.customer ?? ""),
    dash,
  ];
  const racik = [r.kuah, r.rasa, r.level].filter(Boolean).map(String);
  if (racik.length) lines.push(...racik, "");
  for (const l of r.lines) {
    lines.push(...wrap(l.name));
    lines.push(row(`  ${l.qty} x ${num(l.price)}`, num(l.qty * l.price)));
  }
  lines.push(dash, row("TOTAL", rp(r.total)));
  for (const p of r.payments) lines.push(row(p.method, rp(p.amount)));
  lines.push(row("KEMBALIAN", rp(r.change)));
  if (r.note) lines.push(dash, ...wrap(`Catatan: ${r.note}`));
  lines.push(dash, center("Terima kasih!"));
  return lines.join("\n");
}

/** Ubah teks struk menjadi perintah ESC/POS (init, teks, feed, potong). Karakter non-ASCII diganti "?". */
export function escpos(text: string): Uint8Array {
  const body = Array.from(text.replace(/\r/g, "") + "\n\n\n", (c) => {
    const code = c.charCodeAt(0);
    return code === 10 || (code >= 32 && code < 127) ? code : 63;
  });
  return Uint8Array.from([0x1b, 0x40, ...body, 0x1d, 0x56, 0x42, 0x00]);
}

function toBase64(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

/** Tautan intent Android yang membuka aplikasi RawBT dan langsung mencetak ke printer Bluetooth. */
export function rawbtUrl(text: string): string {
  return `intent:base64,${toBase64(escpos(text))}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
