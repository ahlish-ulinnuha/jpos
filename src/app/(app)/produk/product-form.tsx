import Link from "next/link";
import { saveProduct } from "./actions";
import { PhotoField } from "./photo-field";

type P = {
  id: string;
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
  stock: number;
  imageUrl: string | null;
};

export function ProductForm({ product, categories, backHref = "/produk" }: { product: P | null; categories: { id: string; name: string }[]; backHref?: string }) {
  const p = product;
  return (
    <form className="form" action={saveProduct.bind(null, p?.id ?? null)}>
      <label className="full">
        Nama produk
        <input name="name" defaultValue={p?.name} required />
      </label>
      <label>
        SKU / barcode
        <input name="sku" defaultValue={p?.sku} required />
      </label>
      <label>
        Kategori
        <select name="categoryId" defaultValue={p?.categoryId ?? ""} required>
          <option value="" disabled>
            Pilih kategori
          </option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </label>
      <label>
        Harga jual (Rp)
        <input name="price" inputMode="numeric" defaultValue={p?.price ?? ""} required />
      </label>
      <label>
        Harga modal (Rp)
        <input name="cost" inputMode="numeric" defaultValue={p?.cost ?? ""} placeholder="Untuk menghitung laba" />
      </label>
      <label>
        Satuan
        <input name="unit" defaultValue={p?.unit ?? "pcs"} />
      </label>
      <label>
        Stok minimum
        <input name="minStock" inputMode="numeric" defaultValue={p?.minStock ?? ""} placeholder="Peringatan stok menipis" />
      </label>
      <PhotoField current={p?.imageUrl ?? null} />
      <label className="full">
        Deskripsi
        <textarea name="description" rows={2} defaultValue={p?.description ?? ""} />
      </label>
      <label className="check">
        <input type="checkbox" name="visible" defaultChecked={p?.visible ?? true} /> Tampil di menu kasir
      </label>
      <label className="check">
        <input type="checkbox" name="favorite" defaultChecked={p?.favorite ?? false} /> Produk favorit
      </label>
      <label className="check full">
        <input type="checkbox" name="trackStock" defaultChecked={p?.trackStock ?? false} /> Pantau stok di Inventori
        {p?.trackStock ? <span className="tag">Stok sekarang: {p.stock}</span> : null}
      </label>
      <div className="actions">
        <Link className="btn ghost" href={backHref}>
          Batal
        </Link>
        <button className="btn primary" type="submit">
          Simpan
        </button>
      </div>
    </form>
  );
}
