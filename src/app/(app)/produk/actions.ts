"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseProductForm } from "@/lib/forms";
import { parsePhoto, photoUrl, type Photo } from "@/lib/photo";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function saveProduct(id: string | null, form: FormData) {
  await requireOwner();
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
    if (photo) {
      const img = await db.productImage.upsert({
        where: { productId: saved.id },
        update: { mime: photo.mime, data: photo.data },
        create: { productId: saved.id, mime: photo.mime, data: photo.data },
      });
      await db.product.update({ where: { id: saved.id }, data: { imageUrl: photoUrl(saved.id, img.updatedAt) } });
    } else if (removePhoto) {
      await db.productImage.deleteMany({ where: { productId: saved.id } });
      await db.product.update({ where: { id: saved.id }, data: { imageUrl: null } });
    }
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(self, "error", `SKU "${data.sku}" sudah dipakai produk lain`);
    throw e;
  }
  revalidatePath("/kasir");
  revalidatePath("/produk");
  back("/produk", "ok", `Produk "${data.name}" disimpan`);
}
