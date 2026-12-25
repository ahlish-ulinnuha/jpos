"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { compareProducts, parseMajooProducts, type Compared, type DiffField } from "@/lib/majoo-products";

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

const fail = (e: unknown): { ok: false; error: string } => ({ ok: false, error: e instanceof Error ? e.message : "Gagal memproses file" });

/** File dibaca di tablet/browser, lalu dibandingkan di server dengan data JPOS terbaru. */
async function compareFile(table: string[][]) {
  if (!Array.isArray(table) || table.length > 20000) throw new Error("File terlalu besar, maksimal 20.000 baris");
  const parsed = parseMajooProducts(table.map((r) => (Array.isArray(r) ? r.slice(0, 80).map((c) => String(c ?? "").slice(0, 300)) : [])));
  if ("error" in parsed) throw new Error(parsed.error);
  if (!parsed.rows.length) throw new Error("Tidak ada data produk di file");
  const products = await db.product.findMany({ select: { id: true, name: true, sku: true, price: true, cost: true, category: { select: { name: true } } } });
  const compared = compareProducts(
    parsed.rows,
    products.map((p) => ({ ...p, category: p.category.name })),
  );
  return { compared, skipped: parsed.skipped };
}

export async function previewMajoo(table: string[][]): Promise<Result<{ compared: Compared; skipped: number }>> {
  try {
    await requireOwner();
    return { ok: true, data: await compareFile(table) };
  } catch (e) {
    return fail(e);
  }
}

/** Kategori dengan nama ini (huruf besar/kecil diabaikan); dibuat bila belum ada. */
async function categoryId(name: string, cache: Map<string, string>) {
  const k = name.trim().toLowerCase();
  if (cache.has(k)) return cache.get(k)!;
  const found = await db.category.findFirst({ where: { name: { equals: name.trim(), mode: "insensitive" } }, select: { id: true } });
  const id = found?.id ?? (await db.category.create({ data: { name: name.trim().slice(0, 40) } })).id;
  cache.set(k, id);
  return id;
}

export async function applyMajoo(
  table: string[][],
  pick: { update: string[]; fields: DiffField[]; add: number[] },
): Promise<Result<{ updated: number; added: number }>> {
  try {
    await requireOwner();
    const { compared } = await compareFile(table);
    const fields = new Set(pick.fields);
    const want = new Set(pick.update);
    const cats = new Map<string, string>();
    let updated = 0;
    for (const c of compared.changed) {
      if (!want.has(c.jpos.id)) continue;
      const diff = c.diff.filter((f) => fields.has(f));
      if (!diff.length) continue;
      await db.product.update({
        where: { id: c.jpos.id },
        data: {
          ...(diff.includes("price") ? { price: c.majoo.price } : {}),
          ...(diff.includes("cost") ? { cost: c.majoo.cost } : {}),
          ...(diff.includes("name") ? { name: c.majoo.name.slice(0, 80) } : {}),
          ...(diff.includes("category") && c.majoo.category ? { categoryId: await categoryId(c.majoo.category, cats) } : {}),
        },
      });
      updated++;
    }
    const addRows = new Set(pick.add);
    const taken = new Set((await db.product.findMany({ select: { sku: true } })).map((p) => p.sku.toLowerCase()));
    let added = 0;
    for (const m of compared.onlyMajoo) {
      if (!addRows.has(m.row)) continue;
      // SKU wajib unik di JPOS; bila kosong atau sudah dipakai, buat SKU baru.
      let sku = m.sku?.slice(0, 40) ?? "";
      for (let n = 1; !sku || taken.has(sku.toLowerCase()); n++) sku = `MJ${m.row}${n > 1 ? `-${n}` : ""}`;
      taken.add(sku.toLowerCase());
      await db.product.create({
        data: {
          name: m.name.slice(0, 80),
          sku,
          categoryId: await categoryId(m.category ?? "Lainnya", cats),
          price: m.price,
          cost: m.cost,
          unit: m.unit?.slice(0, 20) ?? "pcs",
          visible: m.visible ?? true,
        },
      });
      added++;
    }
    revalidatePath("/produk");
    revalidatePath("/kasir");
    return { ok: true, data: { updated, added } };
  } catch (e) {
    return fail(e);
  }
}
