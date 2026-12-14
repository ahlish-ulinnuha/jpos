import "server-only";
import { db } from "./db";
import { photoUrl, type Photo } from "./photo";

/** Simpan atau hapus foto produk, lalu perbarui imageUrl agar tablet memuat versi baru. */
export async function storeProductPhoto(productId: string, photo: Photo | null, remove: boolean) {
  if (photo) {
    const img = await db.productImage.upsert({
      where: { productId },
      update: { mime: photo.mime, data: photo.data },
      create: { productId, mime: photo.mime, data: photo.data },
    });
    await db.product.update({ where: { id: productId }, data: { imageUrl: photoUrl(productId, img.updatedAt) } });
  } else if (remove) {
    await db.productImage.deleteMany({ where: { productId } });
    await db.product.update({ where: { id: productId }, data: { imageUrl: null } });
  }
}
