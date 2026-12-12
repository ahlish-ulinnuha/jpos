export const INVOICE_PREFIX = "SBJ";

/** yymmdd waktu lokal, contoh 261212 */
export function ymd(date: Date): string {
  const yy = String(date.getFullYear()).slice(2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `${yy}${mm}${dd}`;
}

/**
 * Nomor invoice: SBJ/<kode outlet>/<kode kasir>/<yymmdd>/<unix timestamp detik>,
 * contoh SBJ/01/01/261212/1765543534. `bump` menggeser detik bila nomor bentrok.
 */
export function orderNumber(outletCode: string, cashierCode: string, date: Date, bump = 0): string {
  const unix = Math.floor(date.getTime() / 1000) + bump;
  return `${INVOICE_PREFIX}/${outletCode}/${cashierCode}/${ymd(date)}/${unix}`;
}
