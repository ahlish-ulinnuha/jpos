import { logoEscpos, toBase64, type ReceiptLogo } from "./logo";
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
  /** Nomor panggil harian, dicetak besar di bawah kepala struk dan tiket dapur. */
  callNumber?: number | null;
  /** Pesanan ke-berapa untuk nomor panggil yang sama (2, 3, ...); kosong untuk pesanan pertama. */
  callPart?: number | null;
  /** Judul dan kalimat nomor panggil di struk pelanggan (Pengaturan); kosong = bawaan. Tiket dapur tetap polos. */
  callTitle?: string | null;
  callNote?: string | null;
  date: string;
  cashier: string;
  orderType: string;
  customer?: string | null;
  kuah?: string | null;
  rasa?: string | null;
  level?: string | null;
  note?: string | null;
  /** Tambahan racikan yang dicentang kasir, misal "Ekstra Kencur"; dicetak di catatan. */
  extras?: string[];
  /** `section` diisi untuk kategori yang dicetak di bagian sendiri (misal Minuman). */
  lines: { name: string; qty: number; price: number; section?: string | null; note?: string | null }[];
  /** Bagian sendiri dicetak lebih dulu, lalu garis pembatas dan item campur dengan judul `mainTitle`. */
  sectionsFirst?: boolean;
  mainTitle?: string | null;
  /** Diisi bila ada promo: total sebelum potongan, potongan, dan nama promo. */
  subtotal?: number;
  discount?: number;
  promo?: string | null;
  total: number;
  payments: { method: string; amount: number }[];
  change: number;
  /** Poin pelanggan terdaftar: didapat dari transaksi ini dan saldo sekarang. */
  points?: { earned: number; balance: number } | null;
};

export const RECEIPT_WIDTH = 32; // karakter per baris untuk kertas 58mm

/** Penanda di awal baris agar baris itu dicetak tebal (ESC E). Tidak dihitung sebagai kolom. */
export const BOLD = "\u0002";
/** Penanda baris besar (lebar dan tinggi dobel, tebal), dipakai untuk nomor panggil. Muat 16 karakter. */
export const BIG = "\u0003";

export const CALL_TITLE = "KODE PESANAN";
export const CALL_NOTE = "";

/** Baris nomor panggil besar di tengah, kosong bila transaksi tidak punya nomor panggil. */
function callLines(r: ReceiptData, customer: boolean): string[] {
  if (!r.callNumber) return [];
  const title = customer ? r.callTitle?.trim() || CALL_TITLE : "KODE PESANAN";
  const note = customer ? (r.callNote === undefined || r.callNote === null ? CALL_NOTE : r.callNote.trim()) : "";
  return [
    ...wrap(title.toUpperCase()).map((l) => center(l)),
    BIG + center(String(r.callNumber), RECEIPT_WIDTH / 2),
    ...(r.callPart ? [BOLD + center(`PESANAN KE-${r.callPart}`)] : []),
    ...(note ? wrap(note).map((l) => center(l)) : []),
  ];
}

export function row(left: string, right = "", width = RECEIPT_WIDTH): string {
  const l = left.slice(0, Math.max(0, width - right.length - 1));
  return l + " ".repeat(Math.max(1, width - l.length - right.length)) + right;
}

export function center(s: string, width = RECEIPT_WIDTH): string {
  const t = s.slice(0, width);
  return " ".repeat(Math.floor((width - t.length) / 2)) + t;
}

export function wrap(s: string, width = RECEIPT_WIDTH): string[] {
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

/** Catatan produk di bawah namanya, menjorok sejajar nama: "   * tanpa sayur". */
function noteLines(note: string | null | undefined, indent: number): string[] {
  if (!note?.trim()) return [];
  const pad = " ".repeat(indent);
  return wrap(`* ${note.trim()}`, RECEIPT_WIDTH - indent).map((x) => pad + x);
}

/** "Nama pelanggan - Jenis order", atau jenis order saja bila tanpa nama. */
function orderLabel(r: ReceiptData): string {
  return [r.customer?.trim(), r.orderType].filter(Boolean).join(" - ");
}

/**
 * Racikan dalam satu baris: "Rasa - Kuah - Level". Bila lebih dari 32 kolom, spasi di sekitar
 * tanda "-" dibuang agar tetap muat; baru dipecah ke baris berikut bila masih terlalu panjang.
 */
function racikLines(r: ReceiptData): string[] {
  const parts = [r.rasa, r.kuah, r.level].filter((x): x is string => !!x);
  if (!parts.length) return [];
  const spaced = parts.join(" - ");
  const line = spaced.length <= RECEIPT_WIDTH ? spaced : parts.join("-");
  return wrap(line);
}

/** Racikan lalu catatan (tambahan + catatan order) tebal tepat di bawahnya, diakhiri baris kosong. */
function topLines(r: ReceiptData): string[] {
  const note = [...(r.extras ?? []), r.note?.trim()].filter(Boolean).join(", ");
  const lines = [...racikLines(r), ...(note ? wrap(`Catatan: ${note}`).map((l) => BOLD + l) : [])];
  return lines.length ? [...lines, ""] : [];
}

/** Saat bagian sendiri dicetak di atas dan ada item campur, racikan pindah ke bawah judul seblak. */
function racikUnderMain(r: ReceiptData): boolean {
  return !!r.sectionsFirst && r.lines.some((l) => l.section) && r.lines.some((l) => !l.section);
}

/**
 * Biasanya item campur lebih dulu, lalu tiap bagian sendiri dengan judul rata kiri huruf besar.
 * Dengan `sectionsFirst`, bagian sendiri (misal Minuman, Snack) di atas, lalu garis pembatas putus-putus
 * dan item campur dengan judulnya (default SEBLAK).
 */
function eachSection(r: ReceiptData, out: string[], item: (l: ReceiptData["lines"][number]) => void) {
  const main = r.lines.filter((l) => !l.section);
  const sections = [...new Set(r.lines.map((l) => l.section).filter((s): s is string => !!s))];
  if (r.sectionsFirst && sections.length) {
    sections.forEach((s, i) => {
      if (i > 0) out.push("");
      out.push(s.toUpperCase());
      r.lines.filter((l) => l.section === s).forEach(item);
    });
    if (main.length) {
      // Rasa-Kuah-Level dan catatan ikut di bawah judul seblak, tepat di atas itemnya.
      const top = topLines(r);
      out.push("- ".repeat(RECEIPT_WIDTH / 2).trimEnd(), (r.mainTitle?.trim() || "Seblak").toUpperCase(), ...top.slice(0, -1));
      main.forEach(item);
    }
    return;
  }
  main.forEach(item);
  for (const s of sections) {
    out.push("", s.toUpperCase());
    r.lines.filter((l) => l.section === s).forEach(item);
  }
}

/** Cetakan dapur: tanpa harga dan kaki, hanya jumlah dan nama produk, tetap dibagi per bagian. */
export function kitchenText(r: ReceiptData): string {
  const dash = "-".repeat(RECEIPT_WIDTH);
  const lines = [center("DAPUR"), ...callLines(r, false), dash, row(r.number, r.date), ...wrap(orderLabel(r)), dash];
  if (!racikUnderMain(r)) lines.push(...topLines(r));
  eachSection(r, lines, (l) => {
    const [first, ...rest] = wrap(l.name, RECEIPT_WIDTH - 5);
    lines.push(`${`${l.qty}x`.padEnd(4)} ${first ?? ""}`, ...rest.map((x) => `     ${x}`), ...noteLines(l.note, 5));
  });
  return lines.join("\n");
}

/** Teks struk polos 32 kolom, dipakai untuk pratinjau dan dicetak lewat RawBT. */
export function receiptText(r: ReceiptData): string {
  const dash = "-".repeat(RECEIPT_WIDTH);
  const header = r.header?.length ? r.header : [r.brand.toUpperCase(), r.outlet, ...(r.tagline ? [r.tagline] : [])];
  const footer = r.footer?.length ? r.footer : ["Terima kasih!"];
  const lines = [
    ...header.flatMap((h) => (h.trim() ? wrap(h).map((w) => center(w)) : [""])),
    dash,
    ...(r.callNumber ? [...callLines(r, true), dash] : []),
    row(r.number, r.date),
    row(orderLabel(r), r.cashier),
    dash,
  ];
  if (!racikUnderMain(r)) lines.push(...topLines(r));
  eachSection(r, lines, (l) => {
    // "2x Nama Produk" dengan total harga di kanan; nama panjang lanjut di baris berikut.
    const total = num(l.qty * l.price);
    const qty = `${l.qty}x `;
    const [first, ...rest] = wrap(l.name, RECEIPT_WIDTH - qty.length - total.length - 1);
    lines.push(row(qty + (first ?? ""), total));
    const indent = " ".repeat(qty.length);
    for (const part of rest) lines.push(...wrap(part, RECEIPT_WIDTH - qty.length).map((x) => indent + x));
    lines.push(...noteLines(l.note, qty.length));
  });
  lines.push(dash);
  if (r.discount) {
    lines.push(row("SUBTOTAL", rp(r.subtotal ?? r.total + r.discount)), row("DISKON", `-${rp(r.discount)}`));
    if (r.promo) lines.push(...wrap(`Promo: ${r.promo}`));
  }
  lines.push(row("TOTAL", rp(r.total)));
  for (const p of r.payments) lines.push(row(p.method, rp(p.amount)));
  lines.push(row("KEMBALIAN", rp(r.change)));
  if (r.points) lines.push(row(r.points.earned ? `POIN +${num(r.points.earned)}` : "POIN", `Total ${num(r.points.balance)}`));
  // Satu baris kosong sebelum kaki struk supaya tidak menempel ke garis.
  lines.push(dash, "", ...footer.flatMap((f) => (f.trim() ? wrap(f).map((w) => center(w)) : [""])));
  return lines.join("\n");
}

/** Ubah teks struk menjadi perintah ESC/POS (init, logo, teks, feed, potong). Karakter non-ASCII diganti "?". */
export function escpos(text: string, logo?: ReceiptLogo | null): Uint8Array {
  const ascii = (s: string) =>
    Array.from(s, (c) => {
      const code = c.charCodeAt(0);
      return code >= 32 && code < 127 ? code : 63;
    });
  const body = (text.replace(/\r/g, "") + "\n\n\n").split("\n").flatMap((line, i) => {
    const nl = i ? [10] : [];
    // Baris bertanda BIG: GS ! 0x11 (lebar+tinggi dobel) dan tebal, lalu kembali normal.
    if (line.startsWith(BIG)) return [...nl, 0x1d, 0x21, 0x11, 0x1b, 0x45, 1, ...ascii(line.slice(1)), 0x1b, 0x45, 0, 0x1d, 0x21, 0x00];
    // Baris bertanda BOLD: ESC E 1 ... ESC E 0.
    return line.startsWith(BOLD) ? [...nl, 0x1b, 0x45, 1, ...ascii(line.slice(1)), 0x1b, 0x45, 0] : [...nl, ...ascii(line)];
  });
  return Uint8Array.from([0x1b, 0x40, ...(logo ? logoEscpos(logo) : []), ...body, 0x1d, 0x56, 0x42, 0x00]);
}

/** Tautan intent Android yang membuka aplikasi RawBT dan langsung mencetak ke printer Bluetooth. */
export function rawbtUrl(text: string): string {
  return rawbtBytesUrl(escpos(text));
}

export function rawbtBytesUrl(bytes: Uint8Array): string {
  return `intent:base64,${toBase64(bytes)}#Intent;scheme=rawbt;package=ru.a402d.rawbtprinter;end;`;
}
