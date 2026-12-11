import { describe, expect, it } from "vitest";
import { orderNumber, orderPrefix } from "@/lib/order-number";
import { escpos, kitchenText, rawbtUrl, receiptText, RECEIPT_WIDTH, RECEIPT_WIDTH_SMALL } from "@/lib/receipt";
import { pickBy, titleCase } from "@/lib/text";

const r = {
  brand: "Seblak Jagoan",
  outlet: "Jagoan Gogorante",
  number: "CS/01/261208/0001",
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
  it("uses custom header and footer lines", () => {
    const text = receiptText({ ...r, header: ["SEBLAK JAGOAN", "Jl. Contoh No. 1"], footer: ["WA 0812-0000-0000"] });
    const rows = text.split("\n");
    expect(rows[0].trim()).toBe("SEBLAK JAGOAN");
    expect(rows[1].trim()).toBe("Jl. Contoh No. 1");
    expect(rows[rows.length - 1].trim()).toBe("WA 0812-0000-0000");
    expect(text).not.toContain("Jagoan Gogorante");
  });
  it("puts order number with date, then customer - type with cashier", () => {
    const rows = receiptText({ ...r, date: "11/12/26 19.39" }).split("\n");
    expect(rows).toContain("CS/01/261208/0001 11/12/26 19.39");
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
  it("formats outlet, date and sequence", () => {
    const d = new Date(2026, 11, 8);
    expect(orderNumber("01", d, 84)).toBe("CS/01/261208/0084");
    expect(orderPrefix("01", d)).toBe("CS/01/261208/");
  });
});

describe("hemat kertas", () => {
  it("uses 42 columns for small receipts and fewer lines", () => {
    const normal = receiptText(r).split("\n");
    const small = receiptText({ ...r, small: true }).split("\n");
    for (const line of small) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH_SMALL);
    expect(small[small.indexOf(small.find((l) => l.startsWith("---"))!)]).toHaveLength(RECEIPT_WIDTH_SMALL);
    expect(small.length).toBeLessThan(normal.length);
    expect(small.find((l) => l.startsWith("1x Mie Sayur"))).toMatch(/6\.000$/);
  });
  it("switches the printer to Font B with tight line spacing, then back", () => {
    const bytes = Array.from(escpos("A", true));
    expect(bytes.slice(0, 8)).toEqual([0x1b, 0x40, 0x1b, 0x4d, 0x01, 0x1b, 0x33, 20]);
    expect(bytes).toEqual(expect.arrayContaining([0x1b, 0x4d, 0x00]));
    expect(Array.from(escpos("A")).slice(0, 3)).toEqual([0x1b, 0x40, 65]);
  });
  it("keeps the kitchen ticket at its own size", () => {
    const k = kitchenText({ ...r, small: true, kitchenSmall: false }).split("\n");
    for (const line of k) expect(line.length).toBeLessThanOrEqual(RECEIPT_WIDTH);
    const ks = kitchenText({ ...r, kitchenSmall: true }).split("\n");
    expect(ks.some((l) => l.length > RECEIPT_WIDTH)).toBe(true);
  });
});
