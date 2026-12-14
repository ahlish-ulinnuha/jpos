import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { stockMap } from "@/lib/stock";
import { Flash, type FlashParams } from "@/components/flash";
import { adjustStock, trackProduct } from "./actions";

const TYPE_LABEL = { SALE: "Terjual", STOCK_IN: "Stok masuk", ADJUSTMENT: "Penyesuaian" } as const;

export default async function InventoriPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const home = await db.outlet.findFirst({ orderBy: { createdAt: "asc" }, select: { id: true } });
  const [rawTracked, untracked, moves] = await Promise.all([
    db.product.findMany({ where: { trackStock: true }, orderBy: { name: "asc" }, include: { category: { select: { name: true } } } }),
    db.product.findMany({ where: { trackStock: false }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.stockMovement.findMany({
      // Catatan lama (sebelum multi outlet) tanpa outlet milik outlet pertama.
      where: { OR: [{ outletId: session.outletId }, ...(home?.id === session.outletId ? [{ outletId: null }] : [])] },
      orderBy: { createdAt: "desc" },
      take: 30, include: { product: { select: { name: true } } } }),
  ]);
  const stocks = await stockMap(db, session.outletId, rawTracked);
  const tracked = rawTracked.map((p) => ({ ...p, stock: stocks.get(p.id) ?? 0 }));
  const low = tracked.filter((p) => p.stock <= (p.minStock ?? 0));
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Inventori</h1>
          <p>
            {tracked.length} produk dipantau{low.length ? ` · ${low.length} stok menipis` : ""}. Stok berkurang otomatis setiap penjualan.
          </p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="filters" action={trackProduct}>
        <select name="productId" defaultValue="" aria-label="Produk yang ingin dipantau" style={{ flex: 1, minWidth: 220 }}>
          <option value="" disabled>
            Pilih produk untuk mulai dipantau stoknya
          </option>
          {untracked.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
        <button className="btn primary" type="submit">
          Pantau stok
        </button>
      </form>
      <div className="panel tscroll" style={{ marginBottom: 20 }}>
        <table className="list">
          <thead>
            <tr>
              <th>Produk</th>
              <th>Kategori</th>
              <th className="r">Stok</th>
              <th className="r">Minimum</th>
              <th>Ubah stok</th>
            </tr>
          </thead>
          <tbody>
            {tracked.map((p) => (
              <tr key={p.id}>
                <td>{p.name}</td>
                <td>{p.category.name}</td>
                <td className="r">
                  {p.stock} {p.unit} {p.stock <= (p.minStock ?? 0) && <span className="tag warn">Menipis</span>}
                </td>
                <td className="r">{p.minStock ?? "-"}</td>
                <td>
                  <form className="inline" action={adjustStock}>
                    <input type="hidden" name="productId" value={p.id} />
                    <select name="type" aria-label="Jenis perubahan">
                      <option value="STOCK_IN">Stok masuk (+)</option>
                      <option value="ADJUSTMENT">Hasil hitung (=)</option>
                    </select>
                    <input name="qty" inputMode="numeric" placeholder="Jumlah" aria-label="Jumlah" required />
                    <input name="reason" placeholder="Keterangan" aria-label="Keterangan" />
                    <button type="submit">Simpan</button>
                  </form>
                </td>
              </tr>
            ))}
            {tracked.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  Belum ada produk yang dipantau. Pilih produk di atas untuk mulai.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <h2 style={{ font: "700 20px var(--head)", margin: "0 0 10px" }}>Riwayat stok terbaru</h2>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>Produk</th>
              <th>Jenis</th>
              <th className="r">Perubahan</th>
              <th>Keterangan</th>
            </tr>
          </thead>
          <tbody>
            {moves.map((m) => (
              <tr key={m.id}>
                <td>{m.createdAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", dateStyle: "short", timeStyle: "short" })}</td>
                <td>{m.product.name}</td>
                <td>{TYPE_LABEL[m.type]}</td>
                <td className="r">{m.qty > 0 ? `+${m.qty}` : m.qty}</td>
                <td>{m.reason ?? "-"}</td>
              </tr>
            ))}
            {moves.length === 0 && (
              <tr>
                <td colSpan={5} className="empty">
                  Belum ada riwayat
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
