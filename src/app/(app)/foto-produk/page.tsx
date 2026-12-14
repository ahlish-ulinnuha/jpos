import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { initials } from "@/lib/text";
import { Flash, type FlashParams } from "@/components/flash";

export default async function FotoProdukPage({ searchParams }: { searchParams: FlashParams }) {
  await requireSession();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const cat = sp.kategori ?? "";
  const tanpa = sp.tanpa === "1";
  const [categories, products] = await Promise.all([
    db.category.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.product.findMany({
      where: {
        visible: true,
        category: { visible: true },
        ...(cat ? { categoryId: cat } : {}),
        ...(tanpa ? { imageUrl: null } : {}),
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" } }, { sku: { contains: q, mode: "insensitive" } }] } : {}),
      },
      orderBy: { name: "asc" },
      select: { id: true, name: true, imageUrl: true },
    }),
  ]);
  const qs = new URLSearchParams({ ...(q ? { q } : {}), ...(cat ? { kategori: cat } : {}), ...(tanpa ? { tanpa: "1" } : {}) }).toString();
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Foto Produk</h1>
          <p>Ketuk produk untuk menambah atau mengganti fotonya. Foto langsung tampil di layar Kasir.</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="filters" method="get">
        <input name="q" defaultValue={q} placeholder="Cari nama produk" />
        <select name="kategori" defaultValue={cat} aria-label="Kategori">
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" name="tanpa" value="1" defaultChecked={tanpa} /> Belum ada foto
        </label>
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>
      <div className="photo-grid">
        {products.map((p) => (
          <Link key={p.id} href={`/foto-produk/${p.id}${qs ? `?kembali=${encodeURIComponent(qs)}` : ""}`} className="p">
            <div className="ini">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {p.imageUrl ? <img src={p.imageUrl} alt="" loading="lazy" /> : initials(p.name)}
            </div>
            <div className="n">{p.name}</div>
            <div className="h">{p.imageUrl ? "Ganti foto" : "+ Tambah foto"}</div>
          </Link>
        ))}
        {products.length === 0 && <div className="empty">Produk tidak ditemukan</div>}
      </div>
    </div>
  );
}
