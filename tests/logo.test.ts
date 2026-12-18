import { describe, expect, it } from "vitest";
import { checkLogo, fromBase64, logoEscpos, rasterize, toBase64 } from "@/lib/logo";
import { escpos } from "@/lib/receipt";

/** Gambar RGBA w×h dari fungsi warna per piksel. */
function rgba(w: number, h: number, px: (x: number, y: number) => [number, number, number, number]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) d.set(px(x, y), (y * w + x) * 4);
  return d;
}

describe("logo struk", () => {
  it("hitam jadi bit 1, putih dan transparan jadi 0, bit tertinggi = kiri", () => {
    const img = rgba(16, 2, (x, y) => (y === 1 ? [0, 0, 0, 0] : x < 4 ? [148, 35, 35, 255] : [255, 255, 255, 255]));
    expect(Array.from(rasterize(img, 16, 2, 128))).toEqual([0xf0, 0x00, 0x00, 0x00]);
  });
  it("mode foto: abu-abu 50% jadi kira-kira separuh titik hitam", () => {
    const img = rgba(64, 64, () => [128, 128, 128, 255]);
    const bits = rasterize(img, 64, 64, 128, true);
    const black = Array.from(bits).reduce((a, b) => a + b.toString(2).replace(/0/g, "").length, 0);
    expect(black / (64 * 64)).toBeGreaterThan(0.4);
    expect(black / (64 * 64)).toBeLessThan(0.6);
  });
  it("cek data logo", () => {
    const bits = toBase64(new Uint8Array(2 * 3));
    expect(checkLogo({ width: 16, height: 3, bits })).toBeNull();
    expect(checkLogo({ width: 12, height: 3, bits })).toMatch(/Lebar/);
    expect(checkLogo({ width: 16, height: 4, bits })).toMatch(/rusak/);
    expect(checkLogo({ width: 16, height: 999, bits })).toMatch(/Tinggi/);
    expect(checkLogo({ width: 16, height: 3, bits: "!!" })).toMatch(/rusak/);
  });
  it("ESC/POS: rata tengah, GS v 0 per 64 baris, lalu rata kiri", () => {
    const logo = { width: 16, height: 100, bits: toBase64(new Uint8Array(2 * 100).fill(0xff)) };
    const b = logoEscpos(logo);
    expect(b.slice(0, 3)).toEqual([0x1b, 0x61, 1]);
    expect(b.slice(3, 11)).toEqual([0x1d, 0x76, 0x30, 0, 2, 0, 64, 0]);
    const second = 11 + 2 * 64;
    expect(b.slice(second, second + 8)).toEqual([0x1d, 0x76, 0x30, 0, 2, 0, 36, 0]);
    expect(b.slice(-4)).toEqual([0x1b, 0x61, 0, 10]);
    expect(b.length).toBe(3 + 8 + 128 + 8 + 72 + 4);
  });
  it("logo dicetak setelah init dan sebelum teks", () => {
    const logo = { width: 8, height: 1, bits: toBase64(Uint8Array.of(0xaa)) };
    const b = Array.from(escpos("hi", logo));
    expect(b.slice(0, 5)).toEqual([0x1b, 0x40, 0x1b, 0x61, 1]);
    expect(b.indexOf(0xaa)).toBeLessThan(b.indexOf(104));
    expect(Array.from(escpos("hi")).slice(0, 3)).toEqual([0x1b, 0x40, 104]);
    expect(Array.from(fromBase64(logo.bits))).toEqual([0xaa]);
  });
});
