import { fmtDateTime } from "./dates";
import type { ReceiptData } from "./receipt";

type SaleForReceipt = {
  number: string;
  orderType: string;
  customerName: string | null;
  kuah: string | null;
  rasa: string | null;
  level: string | null;
  note: string | null;
  total: number;
  createdAt: Date;
  paidAt: Date | null;
  items: { name: string; qty: number; price: number }[];
  payments: { method: string; amount: number }[];
  user: { name: string };
};

export function saleToReceipt(sale: SaleForReceipt, outlet: { brand: string; name: string; tagline: string | null }): ReceiptData {
  const paid = sale.payments.reduce((a, p) => a + p.amount, 0);
  return {
    brand: outlet.brand,
    outlet: outlet.name,
    tagline: outlet.tagline,
    number: sale.number,
    date: fmtDateTime(sale.paidAt ?? sale.createdAt),
    cashier: sale.user.name,
    orderType: sale.orderType,
    customer: sale.customerName,
    kuah: sale.kuah,
    rasa: sale.rasa,
    level: sale.level,
    note: sale.note,
    lines: sale.items.map(({ name, qty, price }) => ({ name, qty, price })),
    total: sale.total,
    payments: sale.payments.map(({ method, amount }) => ({ method, amount })),
    change: Math.max(0, paid - sale.total),
  };
}
