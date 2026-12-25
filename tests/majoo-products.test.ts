import { describe, expect, it } from "vitest";
import { compareProducts, moneyCell, parseMajooProducts, type JposProduct } from "../src/lib/majoo-products";

const head = ["Outlet/Grup Outlet", "Nama Produk", "Nama Varian 1", "Pilihan Varian 1", "Nama Varian 2", "Pilihan Varian 2", "Kategori", "Satuan #1", "Harga Modal #1", "Harga Jual Satuan #1", "SKU Satuan #1", "Tampilkan di menu (Y/T)"];
const file = [
  ["Ekspor Daftar Produk "],
  ["Outlet", "Jagoan"],
  head,
  ["Jagoan", "air mineral", "-", "-", "-", "-", "Minuman", "Botol", "-", "5000", "MN1", "Y"],
  ["Jagoan", "Es Teh", "Ukuran", "Large", "-", "-", "Minuman", "pcs", "2000", "8.000", "ETL", "T"],
  ["Jagoan", "+KENCUR", "-", "-", "-", "-", "Kuah", "pcs", "-", "-", "kncr", "Y"],
  ["Jagoan", "Dobel", "-", "-", "-", "-", "Kuah", "pcs", "-", "1000", "MN1", "Y"],
  ["Jagoan", "Baru", "-", "-", "-", "-", "Snack", "pcs", "-", "3000", "-", "Y"],
];

describe("majoo products", () => {
  it("reads money cells", () => {
    expect(moneyCell("5000")).toBe(5000);
    expect(moneyCell("5.000")).toBe(5000);
    expect(moneyCell("Rp 12.500")).toBe(12500);
    expect(moneyCell("5000.0")).toBe(5000);
    expect(moneyCell("-")).toBeNull();
  });

  it("parses the export", () => {
    const r = parseMajooProducts(file);
    if ("error" in r) throw new Error(r.error);
    expect(r.skipped).toBe(0);
    expect(r.rows.map((x) => x.name)).toEqual(["air mineral", "Es Teh - Large", "+KENCUR", "Dobel", "Baru"]);
    expect(r.rows[1]).toMatchObject({ sku: "ETL", price: 8000, cost: 2000, visible: false, category: "Minuman" });
    expect(r.rows[2].price).toBe(0);
    expect(r.rows[4].sku).toBeNull();
    expect(parseMajooProducts([["a", "b"]])).toHaveProperty("error");
  });

  it("compares by sku then name", () => {
    const r = parseMajooProducts(file);
    if ("error" in r) throw new Error(r.error);
    const jpos: JposProduct[] = [
      { id: "1", name: "Air Mineral ", sku: "mn1", category: "minuman", price: 5000, cost: null },
      { id: "2", name: "Es Teh Large", sku: "ETL", category: "Minuman", price: 7000, cost: null },
      { id: "3", name: "+kencur", sku: "KC", category: "Kuah", price: 0, cost: null },
      { id: "4", name: "Level++", sku: "LP4", category: "Kuah", price: 1000, cost: null },
      { id: "5", name: "dobel", sku: "MN1-2", category: "Kuah", price: 1000, cost: null },
      { id: "6", name: "Fish roll", sku: "FR", category: "Frozen", price: 3000, cost: null },
      { id: "7", name: "Bakso", sku: "Fr", category: "Frozen", price: 2500, cost: null },
    ];
    const c = compareProducts(r.rows, jpos);
    expect(c.same).toBe(3);
    expect(c.changed).toHaveLength(1);
    expect(c.changed[0]).toMatchObject({ by: "sku", diff: ["price", "name", "cost"] });
    expect(c.onlyMajoo.map((m) => m.name)).toEqual(["Baru"]);
    expect(c.onlyJpos.map((p) => p.sku)).toEqual(["LP4", "FR", "Fr"]);
    // SKU beda huruf besar/kecil tetap dua produk
    const two = compareProducts(
      [
        { row: 1, name: "Bakso", sku: "Fr", category: null, price: 2500, cost: null, unit: null, visible: null },
        { row: 2, name: "Fish roll", sku: "FR", category: null, price: 3000, cost: null, unit: null, visible: null },
      ],
      jpos,
    );
    expect(two.same).toBe(2);
  });
});
