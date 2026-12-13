export const INVOICE_PREFIX = "SBJ";

/** Kode outlet/kasir: 2 huruf besar atau angka, contoh "GG" atau "K1". */
export const CODE_RE = /^[A-Z0-9]{2}$/;
export const normCode = (v: unknown) => String(v ?? "").trim().toUpperCase();

/**
 * Nomor invoice: SBJ<kode outlet><kode kasir>/<unix timestamp detik>,
 * contoh SBJGGK1/1797079238. `bump` menggeser detik bila nomor bentrok.
 */
export function orderNumber(outletCode: string, cashierCode: string, date: Date, bump = 0): string {
  const unix = Math.floor(date.getTime() / 1000) + bump;
  return `${INVOICE_PREFIX}${outletCode}${cashierCode}/${unix}`;
}
