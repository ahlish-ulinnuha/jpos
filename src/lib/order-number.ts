export const INVOICE_PREFIX = "SBJ";

/** Kode outlet/kasir: 2 huruf besar atau angka, contoh "GG" atau "K1". */
export const CODE_RE = /^[A-Z0-9]{2}$/;
export const normCode = (v: unknown) => String(v ?? "").trim().toUpperCase();

/** yymmdd waktu lokal, contoh 261212 */
export function ymd(date: Date): string {
  const yy = String(date.getFullYear()).slice(2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/**
 * Nomor invoice: SBJ<kode outlet><kode kasir>/<yymmdd>/<unix timestamp detik>,
 * contoh SBJGGK1/261212/1797079238. `bump` menggeser detik bila nomor bentrok.
 */
export function orderNumber(outletCode: string, cashierCode: string, date: Date, bump = 0): string {
  const unix = Math.floor(date.getTime() / 1000) + bump;
  return `${INVOICE_PREFIX}${outletCode}${cashierCode}/${ymd(date)}/${unix}`;
}
