import { num } from "./money";

/** Isi permintaan ubah pembayaran (JSON) sebagai teks, misal "QRIS 20.000 + Tunai 5.000". */
export function requestLabel(json: string): string {
  try {
    return (JSON.parse(json) as { method: string; amount: number }[]).map((p) => `${p.method} ${num(p.amount)}`).join(" + ");
  } catch {
    return "-";
  }
}
