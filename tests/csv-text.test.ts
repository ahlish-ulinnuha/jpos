import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { initials } from "@/lib/text";

describe("parseCsv", () => {
  it("reads quoted fields with commas", () => {
    const rows = parseCsv('nama,deskripsi\nPaket A,"Makaroni, Kerupuk, Telur"\r\nPaket B,-\n');
    expect(rows).toEqual([
      { nama: "Paket A", deskripsi: "Makaroni, Kerupuk, Telur" },
      { nama: "Paket B", deskripsi: "-" },
    ]);
  });
});

describe("initials", () => {
  it("takes up to three initials", () => {
    expect(initials("Basreng Crunchy")).toBe("BC");
    expect(initials("Asam Jawa Large")).toBe("AJL");
    expect(initials("+KENCUR")).toBe("K");
    expect(initials("k. bawang putih")).toBe("KBP");
  });
});
