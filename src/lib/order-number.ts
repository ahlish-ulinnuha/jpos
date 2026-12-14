export const INVOICE_PREFIX = "SBJ";

/** Kode outlet/kasir: 2 huruf besar atau angka, contoh "GG" atau "K1". */
export const CODE_RE = /^[A-Z0-9]{2}$/;
export const normCode = (v: unknown) => String(v ?? "").trim().toUpperCase();

/**
 * Nomor invoice: SBJ<kode outlet><kode kasir><unix timestamp detik>, contoh SBJGGK11797079238
 * (17 karakter, muat satu baris dengan tanggal di struk 32 kolom). `bump` menggeser detik bila nomor bentrok.
 */
export function orderNumber(outletCode: string, cashierCode: string, date: Date, bump = 0): string {
  const unix = Math.floor(date.getTime() / 1000) + bump;
  return `${INVOICE_PREFIX}${outletCode}${cashierCode}${unix}`;
}
