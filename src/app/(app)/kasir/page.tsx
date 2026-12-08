import { db } from "@/lib/db";
import { Kasir } from "./kasir";

export const dynamic = "force-dynamic";

export default async function KasirPage() {
  const [categories, products, options] = await Promise.all([
    db.category.findMany({ where: { visible: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    db.product.findMany({
      where: { visible: true, category: { visible: true } },
      orderBy: { name: "asc" },
      select: { id: true, name: true, sku: true, price: true, imageUrl: true, favorite: true, category: { select: { name: true } } },
    }),
    db.orderOption.findMany({ where: { active: true }, orderBy: [{ type: "asc" }, { sortOrder: "asc" }] }),
  ]);
  return (
    <Kasir
      categories={categories.map((c) => c.name)}
      products={products.map((p) => ({ id: p.id, name: p.name, sku: p.sku, price: p.price, imageUrl: p.imageUrl, favorite: p.favorite, category: p.category.name }))}
      kuahOptions={options.filter((o) => o.type === "KUAH").map((o) => o.name)}
      levelOptions={options.filter((o) => o.type === "LEVEL").map((o) => o.name)}
    />
  );
}
