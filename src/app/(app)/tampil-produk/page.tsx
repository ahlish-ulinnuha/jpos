import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { LEVEL_EXTRA_SKU } from "@/lib/racikan";
import { canHideProducts } from "./actions";
import { ProductToggles } from "./toggles";

export const dynamic = "force-dynamic";

export default async function TampilProdukPage() {
  const session = await requireSession();
  if (!(await canHideProducts(session.outletId, session.role))) redirect("/kasir?akses=owner");
  const [categories, products, hidden] = await Promise.all([
    db.category.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { name: true } }),
    db.product.findMany({
      where: { visible: true, category: { visible: true }, NOT: { sku: LEVEL_EXTRA_SKU } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, price: true, category: { select: { name: true } } },
    }),
    db.hiddenProduct.findMany({ where: { outletId: session.outletId }, select: { productId: true, hiddenBy: true } }),
  ]);
  const by = new Map(hidden.map((h) => [h.productId, h.hiddenBy]));
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Tampil Produk</h1>
          <p>Sembunyikan produk yang sedang habis dari layar Kasir outlet ini, lalu tampilkan lagi saat tersedia. Outlet lain tidak terpengaruh.</p>
        </div>
      </div>
      <ProductToggles
        categories={categories.map((c) => c.name)}
        products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, category: p.category.name, hiddenBy: by.get(p.id) ?? null }))}
      />
    </div>
  );
}
