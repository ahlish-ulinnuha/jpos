import { db } from "./db";
import type { ReceiptLogoView } from "./logo";

/** Logo struk outlet, atau null bila belum diunggah. */
export async function getReceiptLogo(outletId: string): Promise<ReceiptLogoView | null> {
  return db.receiptLogo.findUnique({ where: { outletId }, select: { width: true, height: true, bits: true, png: true } });
}
