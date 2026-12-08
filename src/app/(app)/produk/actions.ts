"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseProductForm } from "@/lib/forms";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function saveProduct(id: string | null, form: FormData) {
  await requireOwner();
  const self = id ? `/produk/${id}` : "/produk/baru";
  const parsed = parseProductForm(form);
  if (!parsed.ok) back(self, "error", parsed.error);
  const data = parsed.data;
  try {
    if (id) await db.product.update({ where: { id }, data });
    else await db.product.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(self, "error", `SKU "${data.sku}" sudah dipakai produk lain`);
    throw e;
  }
  revalidatePath("/kasir");
  revalidatePath("/produk");
  back("/produk", "ok", `Produk "${data.name}" disimpan`);
}
