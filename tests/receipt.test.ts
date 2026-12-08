import { describe, expect, it } from "vitest";
import { orderNumber, orderPrefix } from "@/lib/order-number";
import { escpos, rawbtUrl, receiptText, RECEIPT_WIDTH } from "@/lib/receipt";

const r = {
  brand: "Seblak Jagoan",
  outlet: "Jagoan Gogorante",
  number: "CS/01/261208/0001",
  date: "08/12/2026 19.40",
  cashier: "Kasir 1",
  orderType: "Makan di Tempat",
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
