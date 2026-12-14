import { describe, expect, it } from "vitest";
import { addToCart, cartCount, cartTotal, changeQty, needsRacikan } from "@/lib/cart";
import { levelExtraQty } from "@/lib/racikan";

const bakso = { productId: "1", name: "Bakso Jumbo", price: 5000, category: "Frozen" };
const air = { productId: "2", name: "air mineral", price: 5000, category: "Minuman" };

describe("cart", () => {
  it("adds new lines and increments existing ones", () => {
    let c = addToCart([], bakso);
    c = addToCart(c, bakso);
    c = addToCart(c, air);
    expect(c).toHaveLength(2);
    expect(c[0].qty).toBe(2);
    expect(cartCount(c)).toBe(3);
    expect(cartTotal(c)).toBe(15000);
  });
  it("removes a line when qty drops to zero", () => {
    const c = changeQty(addToCart([], air), "2", -1);
    expect(c).toEqual([]);
  });
  it("needs kuah & level only when a seblak ingredient is in the cart", () => {
    expect(needsRacikan(addToCart([], air))).toBe(false);
    expect(needsRacikan(addToCart([], bakso))).toBe(true);
  });
});

describe("biaya level pedas", () => {
  it("is free up to Level 3 and adds one Level++ per level above it", () => {
    expect(levelExtraQty("Level 1")).toBe(0);
    expect(levelExtraQty("Level 3")).toBe(0);
    expect(levelExtraQty("Level 4")).toBe(1);
    expect(levelExtraQty("Level 5")).toBe(2);
    expect(levelExtraQty("Level 10")).toBe(7);
  });
  it("handles fractions, custom text and empty values", () => {
    expect(levelExtraQty("Level 0.25")).toBe(0);
    expect(levelExtraQty("Level 0.5")).toBe(0);
    expect(levelExtraQty("level 12")).toBe(9);
    expect(levelExtraQty("15")).toBe(12);
    expect(levelExtraQty("pedas banget")).toBe(0);
    expect(levelExtraQty(null)).toBe(0);
  });
});
