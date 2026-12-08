/** Nomor order: CS/<kode outlet>/<yymmdd>/<urutan 4 digit>, contoh CS/01/261208/0084 */
export function orderNumber(outletCode: string, date: Date, seq: number): string {
  const yy = String(date.getFullYear()).slice(2);
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const dd = String(date.getDate()).padStart(2, "0");
  return `CS/${outletCode}/${yy}${mm}${dd}/${String(seq).padStart(4, "0")}`;
}

export function orderPrefix(outletCode: string, date: Date): string {
  return orderNumber(outletCode, date, 0).replace(/0000$/, "");
}
