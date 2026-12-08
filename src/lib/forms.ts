export type ProductInput = {
  name: string;
  sku: string;
  categoryId: string;
  price: number;
  cost: number | null;
  unit: string;
  description: string | null;
  favorite: boolean;
  visible: boolean;
  trackStock: boolean;
  minStock: number | null;
};

type Parsed<T> = { ok: true; data: T } | { ok: false; error: string };

const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const bool = (f: FormData, k: string) => f.get(k) === "on" || f.get(k) === "true";

/** "12.500" / "12500" / "Rp 12.500" -> 12500; kosong -> null; lainnya -> NaN */
export function parseRupiah(v: string): number | null {
  const t = v.replace(/rp/i, "").replace(/[.\s]/g, "").trim();
  if (t === "") return null;
  return /^\d+$/.test(t) ? Number(t) : NaN;
}

export function parseProductForm(f: FormData): Parsed<ProductInput> {
  const name = str(f, "name");
  const sku = str(f, "sku");
  const categoryId = str(f, "categoryId");
  const price = parseRupiah(str(f, "price"));
  const cost = parseRupiah(str(f, "cost"));
  const minRaw = str(f, "minStock");
  const minStock = minRaw === "" ? null : Number(minRaw);
  if (!name) return { ok: false, error: "Nama produk wajib diisi" };
  if (!sku) return { ok: false, error: "SKU wajib diisi" };
  if (!categoryId) return { ok: false, error: "Pilih kategori" };
  if (price === null || Number.isNaN(price)) return { ok: false, error: "Harga jual harus angka" };
  if (Number.isNaN(cost)) return { ok: false, error: "Harga modal harus angka" };
  if (minStock !== null && (!Number.isInteger(minStock) || minStock < 0)) return { ok: false, error: "Stok minimum harus angka bulat" };
  return {
    ok: true,
    data: {
      name,
      sku,
      categoryId,
      price,
      cost,
      unit: str(f, "unit") || "pcs",
      description: str(f, "description") || null,
      favorite: bool(f, "favorite"),
      visible: bool(f, "visible"),
      trackStock: bool(f, "trackStock"),
      minStock,
    },
  };
}

export type CategoryInput = { name: string; sortOrder: number; department: string | null; visible: boolean };

export function parseCategoryForm(f: FormData): Parsed<CategoryInput> {
  const name = str(f, "name");
  const sortOrder = Number(str(f, "sortOrder") || "0");
  if (!name) return { ok: false, error: "Nama kategori wajib diisi" };
  if (!Number.isInteger(sortOrder)) return { ok: false, error: "Urutan harus angka bulat" };
  return { ok: true, data: { name, sortOrder, department: str(f, "department") || null, visible: bool(f, "visible") } };
}

export type StockInput = { productId: string; type: "STOCK_IN" | "ADJUSTMENT"; qty: number; reason: string | null };

/** Stok masuk menambah; penyesuaian mengatur stok menjadi angka hasil hitung fisik. */
export function parseStockForm(f: FormData): Parsed<StockInput> {
  const type = str(f, "type") === "ADJUSTMENT" ? "ADJUSTMENT" : "STOCK_IN";
  const qty = Number(str(f, "qty"));
  if (!str(f, "productId")) return { ok: false, error: "Produk tidak dikenal" };
  if (!Number.isInteger(qty) || (type === "STOCK_IN" ? qty <= 0 : qty < 0)) {
    return { ok: false, error: type === "STOCK_IN" ? "Jumlah stok masuk harus lebih dari 0" : "Hasil hitung harus 0 atau lebih" };
  }
  const reason = str(f, "reason") || null;
  if (type === "ADJUSTMENT" && !reason) return { ok: false, error: "Tulis alasan penyesuaian, misal: rusak, hilang, hitung ulang" };
  return { ok: true, data: { productId: str(f, "productId"), type, qty, reason } };
}
