import { fmtShort } from "./dates";
import { pickBy, titleCase } from "./text";
import type { ReceiptData } from "./receipt";

type SaleForReceipt = {
  number: string;
  callNumber?: number | null;
  callPart?: number | null;
  orderType: string;
  customerName: string | null;
  kuah: string | null;
  rasa: string | null;
  level: string | null;
  extraKencur?: boolean;
  note: string | null;
  subtotal?: number;
  discount?: number;
  promoName?: string | null;
  total: number;
  createdAt: Date;
  paidAt: Date | null;
  items: { name: string; qty: number; price: number; note?: string | null; product?: { category: { name: string; sortOrder: number; receiptSection: boolean } } }[];
  payments: { method: string; amount: number }[];
  user: { name: string };
  pointsEarned?: number;
  /** Saldo poin pelanggan terdaftar saat ini, bila transaksi memakai pelanggan terdaftar. */
  customer?: { points: number } | null;
};

export type OutletForReceipt = { brand: string; name: string; tagline: string | null; receiptHeader?: string | null; receiptFooter?: string | null; receiptMessages?: string | null; receiptSectionsFirst?: boolean; receiptMainTitle?: string | null; callTitle?: string | null; callNote?: string | null };

export const textLines = (v: string | null | undefined) => (v?.trim() ? v.replace(/\r/g, "").trimEnd().split("\n").map((l) => l.trimEnd()) : undefined);

/** Item kategori "bagian sendiri" ditandai dengan nama kategorinya dan diurutkan sesuai urutan kategori. */
function receiptLines(items: SaleForReceipt["items"]): ReceiptData["lines"] {
  const main = items.filter((i) => !i.product?.category.receiptSection);
  const sectioned = items
    .filter((i) => i.product?.category.receiptSection)
    .sort((a, b) => a.product!.category.sortOrder - b.product!.category.sortOrder);
  return [
    ...main.map(({ name, qty, price, note }) => ({ name: titleCase(name), qty, price, note })),
    ...sectioned.map(({ name, qty, price, note, product }) => ({ name: titleCase(name), qty, price, note, section: product!.category.name })),
  ];
}

/** Satu kata-kata penutup acak (tetap untuk nomor order yang sama), lalu baris kaki tetap. */
function footerLines(outlet: OutletForReceipt, number: string): string[] | undefined {
  const message = pickBy(textLines(outlet.receiptMessages)?.filter((l) => l.trim()) ?? [], number);
  const fixed = textLines(outlet.receiptFooter) ?? [];
  // Kata-kata random langsung di bawah garis, lalu satu baris kosong, baru kaki struk.
  const lines = [...(message ? [message] : []), ...(message && fixed.length ? [""] : []), ...fixed];
  return lines.length ? lines : undefined;
}

export function saleToReceipt(sale: SaleForReceipt, outlet: OutletForReceipt): ReceiptData {
  const paid = sale.payments.reduce((a, p) => a + p.amount, 0);
  return {
    brand: outlet.brand,
    outlet: outlet.name,
    tagline: outlet.tagline,
    header: textLines(outlet.receiptHeader),
    footer: footerLines(outlet, sale.number),
    number: sale.number,
    callNumber: sale.callNumber ?? null,
    callPart: sale.callPart ?? null,
    callTitle: outlet.callTitle ?? null,
    callNote: outlet.callNote ?? null,
    date: fmtShort(sale.paidAt ?? sale.createdAt),
    cashier: sale.user.name,
    orderType: sale.orderType,
    customer: sale.customerName,
    kuah: sale.kuah,
    rasa: sale.rasa,
    level: sale.level,
    note: sale.note,
    extras: sale.extraKencur ? ["Ekstra Kencur"] : [],
    lines: receiptLines(sale.items),
    sectionsFirst: outlet.receiptSectionsFirst ?? false,
    mainTitle: outlet.receiptMainTitle ?? null,
    ...(sale.discount ? { subtotal: sale.subtotal, discount: sale.discount, promo: sale.promoName ?? null } : {}),
    total: sale.total,
    payments: sale.payments.map(({ method, amount }) => ({ method, amount })),
    change: Math.max(0, paid - sale.total),
    points: sale.customer ? { earned: sale.pointsEarned ?? 0, balance: sale.customer.points } : null,
  };
}
