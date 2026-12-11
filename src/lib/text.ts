/** Inisial untuk tile produk tanpa foto: "Basreng Crunchy" -> "BC" */
export function initials(name: string): string {
  const words = name
    .replace(/[^A-Za-z0-9 ]/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  return words.map((w) => w[0]).join("").slice(0, 3).toUpperCase() || "?";
}

/** Huruf besar di awal setiap kata: "BASO CABEE" -> "Baso Cabee", "mie sayur / sawi" -> "Mie Sayur / Sawi". */
export function titleCase(s: string): string {
  return s.toLowerCase().replace(/(^|[\s(/\-])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase());
}

/** Pilih satu item secara tetap berdasarkan kunci, sehingga cetak ulang menghasilkan teks yang sama. */
export function pickBy<T>(items: T[], key: string): T | undefined {
  if (!items.length) return undefined;
  let h = 0;
  for (const c of key) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return items[h % items.length];
}
