import { describe, expect, it } from "vitest";
import { addToCart, cartCount, cartTotal, changeQty, needsRacikan } from "@/lib/cart";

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
