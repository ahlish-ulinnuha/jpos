import { describe, expect, it } from "vitest";
import { crc32, xlsxFile } from "@/lib/xlsx-write";

describe("tulis xlsx", () => {
  it("crc32 standar", () => {
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926);
  });
  it("zip berisi bagian-bagian xlsx, teks di-escape dan angka jadi angka", () => {
    const file = xlsxFile([
      ["Produk", "Jumlah", "Catatan"],
      ["Seblak <Pedas> & Kencur", 3, null],
    ]);
    const text = new TextDecoder("latin1").decode(file);
    expect(file.slice(0, 4)).toEqual(Uint8Array.of(0x50, 0x4b, 0x03, 0x04));
    for (const part of ["[Content_Types].xml", "xl/workbook.xml", "xl/worksheets/sheet1.xml", "xl/styles.xml"]) expect(text).toContain(part);
    expect(text).toContain("Seblak &lt;Pedas&gt; &amp; Kencur");
    expect(text).toContain('<c r="B2" s="2"><v>3</v></c>');
    expect(text).not.toContain('r="C2"');
  });
});
