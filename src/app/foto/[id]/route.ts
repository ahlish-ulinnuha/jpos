import { db } from "@/lib/db";

/** Foto produk dari database. URL memuat ?v=..., jadi aman di-cache lama di tablet. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const img = await db.productImage.findUnique({ where: { productId: id } });
  if (!img) return new Response("Foto tidak ditemukan", { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { "Content-Type": img.mime, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
