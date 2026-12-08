/** Format angka rupiah tanpa desimal: 12500 -> "Rp 12.500" */
export function rp(amount: number): string {
  const sign = amount < 0 ? "-" : "";
  return `${sign}Rp ${Math.round(Math.abs(amount)).toLocaleString("id-ID")}`;
}

/** Format angka saja: 12500 -> "12.500" */
export function num(amount: number): string {
  return Math.round(amount).toLocaleString("id-ID");
}
