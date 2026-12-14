import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { rp } from "@/lib/money";
import { Flash, type FlashParams } from "@/components/flash";
import { PhotoField } from "../../produk/photo-field";
import { saveProductPhoto } from "../actions";

export default async function FotoProdukEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  const p = await db.product.findUnique({ where: { id }, select: { id: true, name: true, price: true, imageUrl: true, category: { select: { name: true } } } });
  if (!p) notFound();
  const back = `/foto-produk${sp.kembali ? `?${sp.kembali}` : ""}`;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{p.name}</h1>
          <p>
            {p.category.name} · {rp(p.price)}
          </p>
        </div>
      </div>
      <Flash error={sp.error} />
      <form className="form" action={saveProductPhoto.bind(null, p.id, back)}>
        <PhotoField current={p.imageUrl} />
        <div className="actions">
          <Link className="btn ghost" href={back}>
            Batal
          </Link>
          <button className="btn primary" type="submit">
            Simpan foto
          </button>
        </div>
      </form>
    </div>
  );
}
