import { describe, expect, it } from "vitest";
import { receiptText, RECEIPT_WIDTH } from "@/lib/receipt";
import { saleToReceipt } from "@/lib/receipt-data";

const sale = {
  number: "SBJGGK11",
  orderType: "Dine In",
  customerName: "Adi",
  kuah: null,
  rasa: null,
  level: null,
  note: null,
  total: 5000,
  createdAt: new Date("2026-12-26T05:00:00Z"),
  paidAt: new Date("2026-12-26T05:00:00Z"),
  items: [{ name: "Bakso", qty: 1, price: 5000 }],
  payments: [{ method: "Tunai", amount: 5000 }],
  user: { name: "Kasir 1" },
};
const outlet = { brand: "Seblak Jagoan", name: "Gogorante", tagline: null, receiptMessages: "Makasih ya!", receiptFooter: "WA 0812\nIG @seblak" };

describe("receipt footer order", () => {
  it("prints the random message under the dash, then a blank line, then the fixed footer", () => {
    const lines = receiptText(saleToReceipt(sale, outlet)).split("\n");
    const msg = lines.findIndex((l) => l.trim() === "Makasih ya!");
    expect(lines[msg - 1]).toBe("-".repeat(RECEIPT_WIDTH));
    expect(lines[msg + 1]).toBe("");
    expect(lines[msg + 2].trim()).toBe("WA 0812");
  });

  it("adds no blank line when there is no random message", () => {
    const lines = receiptText(saleToReceipt(sale, { ...outlet, receiptMessages: null })).split("\n");
    const at = lines.findIndex((l) => l.trim() === "WA 0812");
    expect(lines[at - 1]).toBe("-".repeat(RECEIPT_WIDTH));
  });
});
