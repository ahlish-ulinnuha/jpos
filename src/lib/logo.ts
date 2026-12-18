/**
 * Logo struk untuk printer thermal: gambar diubah jadi titik hitam-putih (1 bit per titik), lalu dicetak
 * dengan perintah raster ESC/POS "GS v 0". Dipakai di browser (unggah, cetak) dan di server (cek data).
 */

export type ReceiptLogo = { width: number; height: number; bits: string };
/** Logo beserta gambar pratinjaunya, dikirim dari server ke halaman. */
export type ReceiptLogoView = ReceiptLogo & { png: string };

/** Lebar kertas 58mm = 384 titik. */
export const LOGO_MAX_WIDTH = 384;
export const LOGO_MAX_HEIGHT = 384;
export const LOGO_SIZES = [
  { width: 160, label: "Kecil" },
  { width: 240, label: "Sedang" },
  { width: 320, label: "Besar" },
  { width: 384, label: "Selebar kertas" },
];

export function toBase64(bytes: Uint8Array): string {
  let s = "";
  bytes.forEach((b) => (s += String.fromCharCode(b)));
  return btoa(s);
}

export function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

/**
 * Ubah piksel RGBA (lebar `width`, kelipatan 8) jadi titik hitam-putih. Piksel transparan dianggap putih.
 * `threshold` 0-255: makin besar, makin banyak yang jadi hitam. `dither` meratakan gradasi (foto).
 */
export function rasterize(rgba: Uint8ClampedArray, width: number, height: number, threshold = 128, dither = false): Uint8Array {
  const gray = new Float32Array(width * height);
  for (let i = 0; i < width * height; i++) {
    const a = rgba[i * 4 + 3] / 255;
    const lum = 0.299 * rgba[i * 4] + 0.587 * rgba[i * 4 + 1] + 0.114 * rgba[i * 4 + 2];
    gray[i] = lum * a + 255 * (1 - a);
  }
  const rowBytes = width / 8;
  const out = new Uint8Array(rowBytes * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = y * width + x;
      const black = gray[i] < threshold;
      if (black) out[y * rowBytes + (x >> 3)] |= 0x80 >> (x & 7);
      if (dither) {
        // Floyd-Steinberg: sebar selisihnya ke piksel tetangga yang belum diproses.
        const err = gray[i] - (black ? 0 : 255);
        if (x + 1 < width) gray[i + 1] += (err * 7) / 16;
        if (y + 1 < height) {
          if (x > 0) gray[i + width - 1] += (err * 3) / 16;
          gray[i + width] += (err * 5) / 16;
          if (x + 1 < width) gray[i + width + 1] += err / 16;
        }
      }
    }
  }
  return out;
}

/** Periksa data logo (dari browser) sebelum disimpan. */
export function checkLogo(l: { width: unknown; height: unknown; bits: unknown }): string | null {
  const { width, height, bits } = l;
  if (typeof width !== "number" || !Number.isInteger(width) || width < 8 || width > LOGO_MAX_WIDTH || width % 8) return "Lebar logo tidak valid";
  if (typeof height !== "number" || !Number.isInteger(height) || height < 1 || height > LOGO_MAX_HEIGHT) return `Tinggi logo maksimal ${LOGO_MAX_HEIGHT} titik`;
  if (typeof bits !== "string" || !/^[A-Za-z0-9+/]+=*$/.test(bits)) return "Data logo rusak";
  try {
    if (fromBase64(bits).length !== (width / 8) * height) return "Data logo rusak";
  } catch {
    return "Data logo rusak";
  }
  return null;
}

/** Perintah ESC/POS untuk mencetak logo di tengah, dipecah per 64 baris agar aman untuk buffer printer murah. */
export function logoEscpos(l: ReceiptLogo): number[] {
  const data = fromBase64(l.bits);
  const rowBytes = l.width / 8;
  const out = [0x1b, 0x61, 1]; // rata tengah
  for (let y = 0; y < l.height; y += 64) {
    const h = Math.min(64, l.height - y);
    out.push(0x1d, 0x76, 0x30, 0, rowBytes & 0xff, rowBytes >> 8, h & 0xff, h >> 8);
    for (let i = y * rowBytes; i < (y + h) * rowBytes; i++) out.push(data[i]);
  }
  out.push(0x1b, 0x61, 0, 10); // kembali rata kiri, lalu satu baris kosong
  return out;
}
