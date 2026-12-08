import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";

export default async function KategoriPage({ searchParams }: { searchParams: FlashParams }) {
  await requireOwner();
  const sp = await searchParams;
  const status = sp.status ?? "";
  const categories = await db.category.findMany({
    where: status === "tampil" ? { visible: true } : status === "sembunyi" ? { visible: false } : {},
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    include: { _count: { select: { products: true } } },
  });
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Daftar Kategori</h1>
          <p>Urutan menentukan posisi kategori di layar Kasir.</p>
        </div>
        <Link className="btn primary" href="/kategori/baru">
          + Tambah Kategori
        </Link>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="filters" method="get">
        <select name="status" defaultValue={status} aria-label="Status">
          <option value="">Semua</option>
          <option value="tampil">Tampil di Menu</option>
          <option value="sembunyi">Tidak Tampil di Menu</option>
        </select>
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Nama kategori</th>
              <th className="r">Urutan</th>
              <th className="r">Jumlah produk</th>
              <th>Departemen</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {categories.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/kategori/${c.id}`}>{c.name}</Link>
                </td>
                <td className="r">{c.sortOrder}</td>
                <td className="r">{c._count.products} item</td>
                <td>{c.department ?? "-"}</td>
                <td>{c.visible ? <span className="tag">Tampil di Menu</span> : <span className="tag off">Tidak Tampil</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
