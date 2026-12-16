import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";
import { jakartaNow, toPromoRule } from "@/lib/promo";
import { savePromo } from "../actions";
import { PromoForm } from "../promo-form";

export const dynamic = "force-dynamic";

export default async function PromoEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  await requireOwner();
  const { id } = await params;
  const sp = await searchParams;
  const promo = id === "baru" ? null : await db.promo.findUnique({ where: { id } });
  if (id !== "baru" && !promo) notFound();
  const [outlets, products] = await Promise.all([
    db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.product.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, price: true, category: { select: { name: true } } } }),
  ]);
  return (
    <div className="page">
      <div className="phead">
        <h1>{promo ? "Edit Promo" : "Tambah Promo"}</h1>
      </div>
      <Flash error={sp.error} />
      <PromoForm
        action={savePromo.bind(null, promo?.id ?? null)}
        outlets={outlets}
        products={products.map((p) => ({ id: p.id, name: p.name, price: p.price, category: p.category.name }))}
        today={jakartaNow().date}
        promo={promo && { ...toPromoRule(promo), active: promo.active }}
      />
    </div>
  );
}
