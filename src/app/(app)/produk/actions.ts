"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { requireProductAdder } from "@/lib/product-access";
import { db } from "@/lib/db";
import { parseProductForm } from "@/lib/forms";
import { parsePhoto, type Photo } from "@/lib/photo";
import { storeProductPhoto } from "@/lib/photo-store";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function saveProduct(id: string | null, form: FormData) {
  // Produk baru boleh oleh Kasir yang diizinkan Admin; mengubah produk lama tetap khusus Admin.
  const session = id ? await requireOwner() : await requireProductAdder();
  const owner = session.role === "OWNER";
  const self = id ? `/produk/${id}` : "/produk/baru";
  const parsed = parseProductForm(form);
  if (!parsed.ok) back(self, "error", parsed.error);
  const data = parsed.data;
  let photo: Photo | null = null;
  try {
    photo = parsePhoto(String(form.get("photo") ?? ""));
  } catch (e) {
    back(self, "error", (e as Error).message);
  }
  const removePhoto = form.get("photoRemove") === "1";
  try {
    const saved = id ? await db.product.update({ where: { id }, data }) : await db.product.create({ data });
    await storeProductPhoto(saved.id, photo, removePhoto);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(self, "error", `SKU "${data.sku}" sudah dipakai produk lain`);
    throw e;
  }
  revalidatePath("/kasir");
  revalidatePath("/produk");
  back(owner ? "/produk" : "/produk/baru", "ok", `Produk "${data.name}" disimpan`);
}
