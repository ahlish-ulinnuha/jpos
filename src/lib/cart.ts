export type CartLine = {
  productId: string;
  name: string;
  price: number;
  qty: number;
  category: string;
  /** Catatan opsional untuk produk ini, ikut tercetak di struk dan tiket dapur. */
  note?: string | null;
};

export type Cart = CartLine[];

export function addToCart(cart: Cart, item: Omit<CartLine, "qty">): Cart {
  const found = cart.find((l) => l.productId === item.productId);
  if (found) return cart.map((l) => (l === found ? { ...l, qty: l.qty + 1 } : l));
  return [...cart, { ...item, qty: 1 }];
}

export function changeQty(cart: Cart, productId: string, delta: number): Cart {
  return cart
    .map((l) => (l.productId === productId ? { ...l, qty: l.qty + delta } : l))
    .filter((l) => l.qty > 0);
}

export function setNote(cart: Cart, productId: string, note: string): Cart {
  return cart.map((l) => (l.productId === productId ? { ...l, note } : l));
}

export function cartCount(cart: Cart): number {
  return cart.reduce((a, l) => a + l.qty, 0);
}

export function cartTotal(cart: Cart): number {
  return cart.reduce((a, l) => a + l.price * l.qty, 0);
}

/** Kategori yang berisi bahan seblak, sehingga kasir perlu memilih kuah & level. */
export const SEBLAK_CATEGORIES = ["Kerupuk", "Frozen", "Sayuran", "Menu Paket", "Paket Hemat", "Menu Paket Online"];

export function needsRacikan(cart: Cart): boolean {
  return cart.some((l) => SEBLAK_CATEGORIES.includes(l.category));
}
