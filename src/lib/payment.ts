export const PAYMENT_METHODS = ["Tunai", "Nontunai (EDC)", "Transfer", "QRIS", "Komplimen"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];
export type PaymentEntry = { method: PaymentMethod; amount: number; note?: string | null };

/** Metode yang bisa diberi catatan (penanda) saat bayar. */
export const NOTE_METHODS: readonly string[] = ["QRIS"];

/** Catatan pembayaran yang disimpan: hanya untuk metode di NOTE_METHODS, dirapikan, maksimal 60 karakter. */
export function paymentNote(method: string, note: unknown): string | null {
  if (!NOTE_METHODS.includes(method)) return null;
  return String(note ?? "").replace(/\s+/g, " ").trim().slice(0, 60) || null;
}

/** "QRIS (catatan)" untuk daftar dan ekspor. */
export const methodLabel = (p: { method: string; note?: string | null }) => (p.note ? `${p.method} (${p.note})` : p.method);

export function isPaymentMethod(m: string): m is PaymentMethod {
  return (PAYMENT_METHODS as readonly string[]).includes(m);
}

/** Ringkasan tagihan: sisa yang belum dibayar dan kembalian (hanya dari uang tunai). */
export function summarize(total: number, payments: PaymentEntry[]) {
  const paid = payments.reduce((a, p) => a + p.amount, 0);
  const remaining = Math.max(0, total - paid);
  const over = Math.max(0, paid - total);
  const cash = payments.filter((p) => p.method === "Tunai").reduce((a, p) => a + p.amount, 0);
  // Kelebihan bayar hanya boleh berasal dari uang tunai (kembalian).
  const change = Math.min(over, cash);
  return { paid, remaining, change, overNonCash: over - change };
}

/** Saran nominal uang tunai untuk sisa tagihan: pas, lalu pembulatan ke pecahan umum. */
export function quickCash(remaining: number): number[] {
  if (remaining <= 0) return [];
  const ups = [5000, 10000, 20000, 50000, 100000]
    .map((u) => Math.ceil(remaining / u) * u)
    .filter((v) => v > remaining);
  return [remaining, ...Array.from(new Set(ups))].slice(0, 5);
}

/** Pembayaran sah jika tagihan lunas dan kelebihan bayar hanya dari tunai. */
export function validatePayments(total: number, payments: PaymentEntry[]): string | null {
  if (payments.some((p) => !Number.isInteger(p.amount) || p.amount <= 0)) return "Nominal pembayaran tidak valid";
  const s = summarize(total, payments);
  if (s.remaining > 0) return "Pembayaran belum lunas";
  if (s.overNonCash > 0) return "Pembayaran nontunai tidak boleh melebihi tagihan";
  return null;
}
