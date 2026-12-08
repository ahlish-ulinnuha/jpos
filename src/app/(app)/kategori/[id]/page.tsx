import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";
import { saveCategory } from "../actions";

export default async function KategoriEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  await requireOwner();
  const { id } = await params;
  const sp = await searchParams;
  const c = id === "baru" ? null : await db.category.findUnique({ where: { id } });
  if (id !== "baru" && !c) notFound();
  return (
    <div className="page">
      <div className="phead">
        <h1>{c ? "Ubah Kategori" : "Tambah Kategori"}</h1>
      </div>
      <Flash error={sp.error} />
      <form className="form" action={saveCategory.bind(null, c?.id ?? null)}>
        <label className="full">
          Nama kategori
          <input name="name" defaultValue={c?.name} required />
        </label>
        <label>
          Urutan
          <input name="sortOrder" inputMode="numeric" defaultValue={c?.sortOrder ?? 0} />
        </label>
        <label>
          Departemen
          <input name="department" defaultValue={c?.department ?? ""} placeholder="Opsional" />
        </label>
        <label className="check full">
          <input type="checkbox" name="visible" defaultChecked={c?.visible ?? true} /> Tampil di menu kasir
        </label>
        <div className="actions">
          <Link className="btn ghost" href="/kategori">
            Batal
          </Link>
          <button className="btn primary" type="submit">
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
}
