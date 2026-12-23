import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { requireProductAdder } from "@/lib/product-access";
import { db } from "@/lib/db";
import { stockOf } from "@/lib/stock";
import { Flash, type FlashParams } from "@/components/flash";
import { ProductForm } from "../product-form";

export default async function ProductEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const { id } = await params;
  const session = id === "baru" ? await requireProductAdder() : await requireOwner();
  const sp = await searchParams;
  const [found, categories] = await Promise.all([
    id === "baru" ? null : db.product.findUnique({ where: { id } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
  ]);
  if (id !== "baru" && !found) notFound();
  // Stok yang ditampilkan adalah stok outlet yang sedang dibuka.
  const product = found ? { ...found, stock: await stockOf(db, session.outletId, found.id) } : null;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{product ? "Ubah Produk" : "Tambah Produk"}</h1>
          <p>{product ? product.name : "Produk baru langsung muncul di layar Kasir jika tampil di menu."}</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <ProductForm product={product} categories={categories} backHref={session.role === "OWNER" ? "/produk" : "/kasir"} />
    </div>
  );
}
