"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { parsePhoto, type Photo } from "@/lib/photo";
import { storeProductPhoto } from "@/lib/photo-store";

/** Kasir dan Owner boleh mengganti foto produk; data produk lain tidak tersentuh. */
export async function saveProductPhoto(id: string, back: string, form: FormData) {
  await requireSession();
  const product = await db.product.findUnique({ where: { id }, select: { name: true } });
  if (!product) redirect(`/foto-produk?error=${encodeURIComponent("Produk tidak ditemukan")}`);
  let photo: Photo | null = null;
  try {
    photo = parsePhoto(String(form.get("photo") ?? ""));
  } catch (e) {
    redirect(`/foto-produk/${id}?error=${encodeURIComponent((e as Error).message)}`);
  }
  const remove = form.get("photoRemove") === "1";
  await storeProductPhoto(id, photo, remove);
  revalidatePath("/kasir");
  revalidatePath("/foto-produk");
  const msg = photo ? `Foto "${product.name}" disimpan` : remove ? `Foto "${product.name}" dihapus` : "Tidak ada perubahan";
  const url = back.startsWith("/foto-produk") ? back : "/foto-produk";
  redirect(`${url}${url.includes("?") ? "&" : "?"}ok=${encodeURIComponent(msg)}`);
}
