import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { rp } from "@/lib/money";
import { Flash, type FlashParams } from "@/components/flash";

export default async function ProdukPage({ searchParams }: { searchParams: FlashParams }) {
  await requireOwner();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const cat = sp.kategori ?? "";
  const [categories, products] = await Promise.all([
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.product.findMany({
      where: {
        ...(cat ? { categoryId: cat } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {}),
      },
      orderBy: { name: "asc" },
      include: { category: { select: { name: true } } },
    }),
  ]);
  const noCost = products.filter((p) => p.cost === null).length;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Produk</h1>
          <p>
            {products.length} produk{noCost ? ` · ${noCost} belum ada harga modal` : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn ghost" href="/produk/majoo">
            Bandingkan majoo
          </Link>
          <Link className="btn primary" href="/produk/baru">
            + Tambah Produk
          </Link>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="filters" method="get">
        <input name="q" defaultValue={q} placeholder="Cari nama atau SKU" aria-label="Cari produk" />
        <select name="kategori" defaultValue={cat} aria-label="Kategori">
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Nama produk</th>
              <th>Kategori</th>
              <th>SKU</th>
              <th className="r">Harga jual</th>
              <th className="r">Harga modal</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id}>
                <td>
                  <Link href={`/produk/${p.id}`}>{p.name}</Link>
                </td>
                <td>{p.category.name}</td>
                <td>{p.sku}</td>
                <td className="r">{rp(p.price)}</td>
                <td className="r">{p.cost === null ? <span className="tag off">Belum diisi</span> : rp(p.cost)}</td>
                <td>{p.visible ? <span className="tag">Tampil</span> : <span className="tag off">Tidak tampil</span>}</td>
              </tr>
            ))}
            {products.length === 0 && (
              <tr>
                <td colSpan={6} className="empty">
                  Tidak ada produk yang cocok
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
