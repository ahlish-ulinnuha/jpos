import { describe, expect, it } from "vitest";
import { parseCategoryForm, parseProductForm, parseRupiah, parseStockForm } from "@/lib/forms";
import { parseUserForm, WEAK_PINS } from "@/lib/user-form";

const fd = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("parseRupiah", () => {
  it("accepts dotted, prefixed and plain numbers", () => {
    expect(parseRupiah("12.500")).toBe(12500);
    expect(parseRupiah("Rp 3.000")).toBe(3000);
    expect(parseRupiah("")).toBeNull();
    expect(parseRupiah("12,5")).toBeNaN();
  });
});

describe("parseProductForm", () => {
  it("parses a valid product", () => {
    const r = parseProductForm(fd({ name: "Bakso Jumbo", sku: "FZ1", categoryId: "c1", price: "5.000", cost: "", visible: "on" }));
    expect(r).toEqual({
      ok: true,
      data: { name: "Bakso Jumbo", sku: "FZ1", categoryId: "c1", price: 5000, cost: null, unit: "pcs", description: null, favorite: false, visible: true, trackStock: false, minStock: null },
    });
  });
  it("rejects missing name and bad price", () => {
    expect(parseProductForm(fd({ sku: "x", categoryId: "c", price: "1" }))).toMatchObject({ ok: false });
    expect(parseProductForm(fd({ name: "a", sku: "x", categoryId: "c", price: "abc" }))).toEqual({ ok: false, error: "Harga jual harus angka" });
  });
});

describe("parseCategoryForm", () => {
  it("requires a name", () => {
    expect(parseCategoryForm(fd({ name: "" }))).toMatchObject({ ok: false });
    expect(parseCategoryForm(fd({ name: "Snack", sortOrder: "8", visible: "on" }))).toEqual({ ok: true, data: { name: "Snack", sortOrder: 8, department: null, visible: true } });
  });
});

describe("parseStockForm", () => {
  it("requires positive stock-in and a reason for adjustments", () => {
    expect(parseStockForm(fd({ productId: "p", type: "STOCK_IN", qty: "0" }))).toMatchObject({ ok: false });
    expect(parseStockForm(fd({ productId: "p", type: "STOCK_IN", qty: "10" }))).toMatchObject({ ok: true, data: { qty: 10 } });
    expect(parseStockForm(fd({ productId: "p", type: "ADJUSTMENT", qty: "3" }))).toMatchObject({ ok: false });
    expect(parseStockForm(fd({ productId: "p", type: "ADJUSTMENT", qty: "0", reason: "rusak" }))).toMatchObject({ ok: true });
  });
});

describe("akun kasir", () => {
  const f = (o: Record<string, string>) => {
    const d = new FormData();
    for (const [k, v] of Object.entries(o)) d.set(k, v);
    return d;
  };
  it("requires a name, 2-digit code and a 6-digit PIN for new accounts", () => {
    expect(parseUserForm(f({ name: "Rina", code: "k2", pin: "482915" }), true)).toEqual({ ok: true, data: { name: "Rina", code: "K2", role: "KASIR", active: true, pin: "482915", email: null, password: null } });
    expect(parseUserForm(f({ name: "Rina", code: "K", pin: "482915" }), true).ok).toBe(false);
    expect(parseUserForm(f({ name: "Rina", code: "02" }), true).ok).toBe(false);
    expect(parseUserForm(f({ name: "Rina", code: "02", pin: "12345" }), true).ok).toBe(false);
  });
  it("keeps the old PIN when editing with an empty PIN", () => {
    const r = parseUserForm(f({ name: "Rina", code: "02", role: "OWNER", active: "on" }), false);
    expect(r).toEqual({ ok: true, data: { name: "Rina", code: "02", role: "OWNER", active: true, pin: null, email: null, password: null } });
    expect(WEAK_PINS.has("000000")).toBe(true);
  });
  it("accepts an owner email + password, and ignores them for kasir", () => {
    const owner = parseUserForm(f({ name: "Nuha", code: "OW", role: "OWNER", active: "on", email: " Owner@Contoh.ID ", password: "rahasia123" }), false);
    expect(owner.ok && owner.data.email).toBe("owner@contoh.id");
    expect(owner.ok && owner.data.password).toBe("rahasia123");
    const kasir = parseUserForm(f({ name: "Rina", code: "K2", role: "KASIR", active: "on", email: "a@b.id", password: "rahasia123" }), false);
    expect(kasir.ok && kasir.data.email).toBe(null);
    expect(parseUserForm(f({ name: "N", code: "OW", role: "OWNER", email: "bukan-email" }), false).ok).toBe(false);
    expect(parseUserForm(f({ name: "N", code: "OW", role: "OWNER", email: "a@b.id", password: "pendek" }), false).ok).toBe(false);
    expect(parseUserForm(f({ name: "N", code: "OW", role: "OWNER", password: "rahasia123" }), false).ok).toBe(false);
  });
});
