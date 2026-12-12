/** Pilihan racikan seblak bawaan. Disimpan di tabel OrderOption agar bisa diubah tanpa ganti kode. */
export const KUAH_OPTIONS = ["K. Sedang", "K. Nyemek", "K. Banyak", "K. Dikit"];
export const RASA_OPTIONS = ["Original", "Gurih", "Pedas Asin", "Pedas Manis", "Gurih Manis"];
export const LEVEL_CUSTOM = "Lain-lain";
export const LEVEL_OPTIONS = [...Array.from({ length: 10 }, (_, i) => `Level ${i + 1}`), "Level 0.25", "Level 0.5", LEVEL_CUSTOM];

export const ORDER_TYPES = ["Dine In", "Take Away", "Grab Food", "Shopee Food", "GoFood", "DO", "Pickup"];

/** Level 1 sampai 3 gratis; tiap level di atasnya menambah 1x produk Level++. */
export const LEVEL_FREE_UP_TO = 3;
export const LEVEL_EXTRA_SKU = "LP4";
export const LEVEL_EXTRA_NAME = "Level++";

/** Jumlah Level++ untuk level terpilih, misal "Level 5" atau tulisan "Level 12" di Lain-lain. */
export function levelExtraQty(level: string | null | undefined): number {
  const m = level?.match(/\d+(?:[.,]\d+)?/);
  if (!m) return 0;
  const n = Math.floor(Number(m[0].replace(",", ".")));
  return Number.isFinite(n) ? Math.min(Math.max(0, n - LEVEL_FREE_UP_TO), 100) : 0;
}
