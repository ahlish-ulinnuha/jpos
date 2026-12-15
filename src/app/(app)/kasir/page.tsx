import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { LEVEL_EXTRA_SKU } from "@/lib/racikan";
import { Kasir } from "./kasir";

export const dynamic = "force-dynamic";

/** Urutan "Terlaris" dihitung dari penjualan beberapa hari terakhir. */
const SOLD_DAYS = 30;

export default async function KasirPage() {
  const session = await requireSession();
  const since = new Date(Date.now() - SOLD_DAYS * 86_400_000);
  const [categories, products, options, shift, levelExtra, sold] = await Promise.all([
    db.category.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.product.findMany({
      // Produk yang disembunyikan di outlet ini (misal habis) tidak tampil di Kasir.
      where: { visible: true, category: { visible: true }, hiddenIn: { none: { outletId: session.outletId } } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true, price: true, imageUrl: true, favorite: true, category: { select: { name: true } } },
    }),
    db.orderOption.findMany({ where: { active: true }, orderBy: [{ type: "asc" }, { sortOrder: "asc" }] }),
    db.shift.findFirst({ where: { outletId: session.outletId, closedAt: null }, select: { id: true } }),
    db.product.findUnique({ where: { sku: LEVEL_EXTRA_SKU }, select: { id: true, name: true, price: true, category: { select: { name: true } } } }),
    // Jumlah terjual per produk di outlet ini, untuk urutan "Terlaris".
    db.saleItem.groupBy({
      by: ["productId"],
      where: { sale: { outletId: session.outletId, status: "PAID", createdAt: { gte: since } } },
      _sum: { qty: true },
    }),
  ]);
  const soldMap = new Map(sold.map((s) => [s.productId, s._sum.qty ?? 0]));
  return (
    <Kasir
      categories={categories.map((c) => c.name)}
      products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, price: p.price, imageUrl: p.imageUrl, favorite: p.favorite, category: p.category.name, sold: soldMap.get(p.id) ?? 0 }))}
      kuahOptions={options.filter((o) => o.type === "KUAH").map((o) => o.name)}
      rasaOptions={options.filter((o) => o.type === "RASA").map((o) => o.name)}
      levelOptions={options.filter((o) => o.type === "LEVEL").map((o) => o.name)}
      shiftOpen={!!shift}
      levelExtra={levelExtra ? { productId: levelExtra.id, name: levelExtra.name, price: levelExtra.price, category: levelExtra.category.name } : null}
    />
  );
}
