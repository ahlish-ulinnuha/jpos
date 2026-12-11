/** Pilihan racikan seblak bawaan. Disimpan di tabel OrderOption agar bisa diubah tanpa ganti kode. */
export const KUAH_OPTIONS = ["K. Sedang", "K. Nyemek", "K. Banyak", "K. Dikit"];
export const RASA_OPTIONS = ["Original", "Gurih", "Pedas Asin", "Pedas Manis", "Gurih Manis"];
export const LEVEL_CUSTOM = "Lain-lain";
export const LEVEL_OPTIONS = [...Array.from({ length: 10 }, (_, i) => `Level ${i + 1}`), "Level 0.25", "Level 0.5", LEVEL_CUSTOM];

export const ORDER_TYPES = ["Dine In", "Take Away", "Grab Food", "Shopee Food", "GoFood", "DO", "Pickup"];
