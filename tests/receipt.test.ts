import { describe, expect, it } from "vitest";
import { callNumberFor } from "@/lib/dates";
import { orderNumber } from "@/lib/order-number";
import { BIG, BOLD, escpos, kitchenText, rawbtUrl, receiptText, RECEIPT_WIDTH } from "@/lib/receipt";
import { pickBy, titleCase } from "@/lib/text";

const r = {
  brand: "Seblak Jagoan",
  outlet: "Jagoan Gogorante",
  number: "SBJGGK11765197600",
  date: "08/12/2026 19.40",
  cashier: "Kasir 1",
  orderType: "Dine In",
  customer: "Adi",
  kuah: "Kuah Nyemek",
  level: "Level 2",
  lines: [
    { name: "Bakso Jumbo", qty: 2, price: 5000 },
    { name: "Mie Sayur pokcoy / sawi dengan nama yang sangat panjang sekali", qty: 1, price: 6000 },
  ],
  total: 16000,
  payments: [{ method: "Tunai", amount: 20000 }],
  change: 4000,
};

describe("receipt", () => {
  it("prints extras and the order note in bold right under Rasa - Kuah - Level", () => {
    const withNote = { ...r, rasa: "Original", extras: ["Ekstra Kencur"], note: "pedas dipisah" };
    for (const text of [receiptText(withNote), kitchenText(withNote)]) {
      const lines = text.split("\n");
      for (const line of lines) expect(line.replace(BOLD, "").length).toBeLessThanOrEqual(RECEIPT_WIDTH);
      const i = lines.findIndex((l) => l.includes("Original - Kuah Nyemek - Level 2"));
      expect(lines[i + 1]).toBe(`${BOLD}Catatan: Ekstra Kencur, pedas`);
      expect(lines[i + 2]).toBe(`${BOLD}dipisah`);
      expect(lines[i + 3]).toBe("");
      expect(lines.filter((l) => l.includes("Catatan"))).toHaveLength(1);
    }
    const bytes = Array.from(escpos(`a\n${BOLD}Catatan`));
    expect(bytes.slice(2, 8)).toEqual([97, 10, 0x1b, 0x45, 1, 67]);
    expect(bytes.includes(2)).toBe(false);
  });
  it("prints a product note under its line on receipt and kitchen ticket", () => {
    const withNote = { ...r, lines: [{ name: "Bakso Jumbo", qty: 2, price: 5000, note: "tanpa saus, dipisah dari kuah ya kak" }, r.lines[1]] };
    for (const text of [receiptText(withNote), kitchenText(withNote)]) {
      const lines = text.split("\n");
      for (const line of lines) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
      const i = lines.findIndex((l) => l.includes("Bakso Jumbo"));
      expect(lines[i + 1]).toMatch(/^\s+\* tanpa saus/);
    }
    expect(receiptText(r)).not.toContain("*");
  });
  it("fits every line in 32 columns", () => {
    const text = receiptText(r);
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
    expect(text).toContain("TOTAL");
    expect(text).toContain("Rp 16.000");
    expect(text).toContain("KEMBALIAN");
    expect(text).toContain("Kuah Nyemek");
  });
  it("prints Rasa - Kuah - Level on one line, and separate sections at the bottom", () => {
    const text = receiptText({
      ...r,
      rasa: "Pedas Manis",
      lines: [
        { name: "Es Teh", qty: 1, price: 5000, section: "Minuman" },
        { name: "Bakso Jumbo", qty: 2, price: 5000 },
      ],
    });
    const rows = text.split("\n");
    const racik = rows.indexOf("Pedas Manis-Kuah Nyemek-Level 2");
    expect(racik).toBeGreaterThan(0);
    expect(rows[racik + 1]).toBe("");
    const bakso = rows.findIndex((l) => l.startsWith("2x Bakso Jumbo"));
    const section = rows.indexOf("MINUMAN");
    expect(bakso).toBeGreaterThan(racik);
    expect(section).toBeGreaterThan(bakso);
    expect(rows.findIndex((l) => l.startsWith("1x Es Teh"))).toBeGreaterThan(section);
  });
  it("can print separate sections first, then mixed items under a divider with a title", () => {
    const lines = [
      { name: "Bakso Jumbo", qty: 2, price: 5000 },
      { name: "Es Teh", qty: 1, price: 5000, section: "Minuman" },
      { name: "Makaroni", qty: 1, price: 3000, section: "Snack" },
    ];
    for (const text of [receiptText({ ...r, lines, sectionsFirst: true }), kitchenText({ ...r, lines, sectionsFirst: true })]) {
      const rows = text.split("\n");
      const minuman = rows.indexOf("MINUMAN");
      const snack = rows.indexOf("SNACK");
      const seblak = rows.indexOf("SEBLAK");
      expect(minuman).toBeGreaterThan(0);
      expect(snack).toBeGreaterThan(minuman);
      expect(rows[seblak - 1]).toMatch(/^(- )+-$/);
      expect(seblak).toBeGreaterThan(snack);
      expect(rows[seblak + 1]).toBe("Kuah Nyemek - Level 2");
      expect(rows.filter((l) => l === "Kuah Nyemek - Level 2")).toHaveLength(1);
      expect(rows.findIndex((l) => l.includes("Bakso Jumbo"))).toBeGreaterThan(seblak + 1);
    }
    expect(receiptText({ ...r, lines, sectionsFirst: true, mainTitle: "Menu Utama" }).split("\n")).toContain("MENU UTAMA");
    // Tanpa bagian sendiri, tidak ada pembatas atau judul.
    expect(receiptText({ ...r, sectionsFirst: true })).not.toContain("SEBLAK\n");
  });
  it("uses custom header and footer lines", () => {
    const text = receiptText({ ...r, header: ["SEBLAK JAGOAN", "Jl. Contoh No. 1"], footer: ["WA 0812-0000-0000"] });
    const rows = text.split("\n");
    expect(rows[0].trim()).toBe("SEBLAK JAGOAN");
    expect(rows[1].trim()).toBe("Jl. Contoh No. 1");
    expect(rows[rows.length - 1].trim()).toBe("WA 0812-0000-0000");
    expect(text).not.toContain("Jagoan Gogorante");
  });
  it("puts the order number with the date on one line, then customer - type with cashier", () => {
    const rows = receiptText({ ...r, date: "11/12/26 19.39" }).split("\n");
    expect(rows).toContain("SBJGGK11765197600 11/12/26 19.39");
    expect(kitchenText({ ...r, date: "11/12/26 19.39" }).split("\n")).toContain("SBJGGK11765197600 11/12/26 19.39");
    expect(rows.find((l) => l.startsWith("Adi - Dine In"))?.trimEnd().endsWith("Kasir 1")).toBe(true);
  });
  it("prints a kitchen ticket without prices or footer, split by section", () => {
    const text = kitchenText({ ...r, rasa: "Gurih", note: "Tanpa sayur", lines: [{ name: "Es Teh", qty: 2, price: 5000, section: "Minuman" }, ...r.lines] });
    for (const line of text.split("\n")) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
    const rows = text.split("\n");
    expect(rows).toContain("Gurih - Kuah Nyemek - Level 2");
    expect(receiptText({ ...r, rasa: "Gurih", kuah: "Kuah Dikit", level: "Level 3" })).toContain("\nGurih - Kuah Dikit - Level 3\n");
    expect(rows).toContain("2x   Bakso Jumbo");
    expect(rows.indexOf("MINUMAN")).toBeLessThan(rows.indexOf("2x   Es Teh"));
    expect(rows.indexOf("MINUMAN")).toBeGreaterThan(rows.indexOf("2x   Bakso Jumbo"));
    expect(text).toContain("Catatan: Tanpa sayur");
    expect(text).not.toMatch(/Rp|TOTAL|Terima kasih|5\.000/);
  });
  it("capitalizes each word and picks a stable message", () => {
    expect(titleCase("BASO CABEE")).toBe("Baso Cabee");
    expect(titleCase("Mie Sayur pokcoy / sawi")).toBe("Mie Sayur Pokcoy / Sawi");
    const msgs = ["a", "b", "c"];
    expect(pickBy(msgs, "CS/01/261211/0001")).toBe(pickBy(msgs, "CS/01/261211/0001"));
    expect(pickBy([], "x")).toBeUndefined();
  });
  it("prints each item as qty x name with the line total on the right", () => {
    const rows = receiptText(r).split("\n");
    expect(rows).toContain("2x Bakso Jumbo" + " ".repeat(32 - 14 - 6) + "10.000");
    const long = rows.findIndex((l) => l.startsWith("1x Mie Sayur"));
    expect(rows[long].endsWith("6.000")).toBe(true);
    expect(rows[long + 1].startsWith("   ")).toBe(true);
    expect(receiptText(r)).not.toMatch(/ x 5\.000/);
  });
  it("wraps ESC/POS with init and cut", () => {
    const b = escpos("Hé");
    expect(Array.from(b.slice(0, 2))).toEqual([0x1b, 0x40]);
    expect(b[2]).toBe(72);
    expect(b[3]).toBe(63);
    expect(Array.from(b.slice(-4))).toEqual([0x1d, 0x56, 0x42, 0x00]);
  });
  it("builds a RawBT intent url", () => {
    expect(rawbtUrl("hi")).toMatch(/^intent:base64,[A-Za-z0-9+/=]+#Intent;scheme=rawbt;package=ru\.a402d\.rawbtprinter;end;$/);
  });
});

describe("order number", () => {
  it("formats SBJ<outlet><cashier><unix timestamp>", () => {
    const d = new Date(2026, 11, 12, 19, 35, 34);
    const unix = Math.floor(d.getTime() / 1000);
    expect(orderNumber("GG", "K1", d)).toBe(`SBJGGK1${unix}`);
    expect(orderNumber("GG", "K1", d, 1)).toBe(`SBJGGK1${unix + 1}`);
    expect(orderNumber("GG", "K1", d).length).toBeLessThanOrEqual(RECEIPT_WIDTH);
  });
});

describe("receipt promo", () => {
  it("prints subtotal, discount and promo name when a promo is used", () => {
    const t = receiptText({ ...r, subtotal: r.total + 2000, discount: 2000, promo: "Promo Akhir Tahun" });
    expect(t).toMatch(/SUBTOTAL\s+Rp [\d.]+/);
    expect(t).toMatch(/DISKON\s+-Rp 2\.000/);
    expect(t).toContain("Promo: Promo Akhir Tahun");
    expect(receiptText(r)).not.toContain("DISKON");
  });
  it("prints the call number big on receipt and kitchen ticket", () => {
    const withCall = { ...r, callNumber: 12 };
    for (const t of [receiptText(withCall), kitchenText(withCall)]) {
      const lines = t.split("\n");
      const big = lines.find((l) => l.startsWith(BIG))!;
      expect(big.slice(1).trim()).toBe("12");
      expect(big.length - 1).toBeLessThanOrEqual(RECEIPT_WIDTH / 2);
    }
    expect(kitchenText(withCall)).toContain("KODE PESANAN");
    expect(receiptText(withCall)).toContain("KODE PESANAN");
    expect(receiptText({ ...withCall, callNote: "Tunggu dipanggil ya" })).toContain("Tunggu dipanggil ya");
    const pro = receiptText({ ...withCall, callTitle: "Order No.", callNote: "" });
    expect(pro).toContain("ORDER NO.");
    expect(pro).not.toContain("Tunggu");
    expect(receiptText(r)).not.toContain("KODE PESANAN");
    expect(kitchenText({ ...r, callNumber: 7, callPart: 2 })).toContain("PESANAN KE-2");
    expect(receiptText(withCall)).not.toContain("PESANAN KE-");
    const bytes = Array.from(escpos(receiptText(withCall)));
    const at = bytes.findIndex((b, i) => b === 0x1d && bytes[i + 1] === 0x21 && bytes[i + 2] === 0x11);
    expect(at).toBeGreaterThan(0);
    expect(bytes.slice(at).findIndex((b, i, a) => b === 0x1d && a[i + 1] === 0x21 && a[i + 2] === 0x00)).toBeGreaterThan(0);
  });
});

describe("receipt footer", () => {
  it("leaves one blank line between the last dash and the footer", () => {
    const lines = receiptText({ ...r, footer: ["Terima kasih"] }).split("\n");
    const at = lines.findIndex((l) => l.trim() === "Terima kasih");
    expect(lines[at - 1]).toBe("");
    expect(lines[at - 2]).toBe("-".repeat(RECEIPT_WIDTH));
  });
});

describe("call number", () => {
  it("wraps at the caller machine limit", () => {
    expect([1, 2, 20, 21, 22, 40, 41].map((s) => callNumberFor(s, 20))).toEqual([1, 2, 20, 1, 2, 20, 1]);
    expect(callNumberFor(55, 0)).toBe(55);
  });
});
