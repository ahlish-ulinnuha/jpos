/** Foto produk dikirim dari tablet sebagai data URL yang sudah diperkecil. */
export const PHOTO_MAX_BYTES = 400 * 1024;
const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export type Photo = { mime: string; data: Uint8Array<ArrayBuffer> };

/** Data URL -> foto; null bila kosong. Melempar galat bila bukan gambar atau terlalu besar. */
export function parsePhoto(v: string | null | undefined): Photo | null {
  if (!v) return null;
  const m = DATA_URL.exec(v);
  if (!m) throw new Error("Foto harus berupa gambar JPG, PNG, atau WebP");
  const data = new Uint8Array(Buffer.from(m[2], "base64"));
  if (!data.length) return null;
  if (data.length > PHOTO_MAX_BYTES) throw new Error("Foto terlalu besar, pilih foto lain");
  return { mime: m[1], data };
}

/** URL foto; `v` berubah tiap foto diganti sehingga cache tablet ikut terbarui. */
export const photoUrl = (productId: string, version: Date | number) => `/foto/${productId}?v=${typeof version === "number" ? version : version.getTime()}`;
