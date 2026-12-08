"use server";

import { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { orderNumber, orderPrefix } from "@/lib/order-number";
import { isPaymentMethod, summarize, validatePayments, type PaymentEntry } from "@/lib/payment";
import type { ReceiptData } from "@/lib/receipt";

export type OrderInput = {
  saleId?: string | null;
  lines: { productId: string; qty: number }[];
  orderType: string;
  customerName?: string;
  kuah?: string | null;
  level?: string | null;
  note?: string;
};

export type HeldOrder = {
  id: string;
  number: string;
  orderType: string;
  customerName: string | null;
  kuah: string | null;
  level: string | null;
  note: string | null;
  total: number;
  createdAt: string;
  lines: { productId: string; name: string; price: number; qty: number; category: string }[];
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/** Ambil harga dari database (bukan dari tablet) dan hitung subtotal. */
async function priceLines(lines: OrderInput["lines"]) {
  const clean = lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (!clean.length) throw new Error("Keranjang masih kosong");
  const products = await db.product.findMany({ where: { id: { in: clean.map((l) => l.productId) } } });
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = clean.map((l) => {
    const p = byId.get(l.productId);
    if (!p) throw new Error("Ada produk yang sudah tidak tersedia");
    return { productId: p.id, name: p.name, price: p.price, qty: l.qty, trackStock: p.trackStock };
  });
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
  return { items, subtotal };
}

/** Buat nomor order berikutnya untuk outlet & hari ini. */
async function nextNumber(tx: Prisma.TransactionClient, outletId: string) {
  const outlet = await tx.outlet.findUniqueOrThrow({ where: { id: outletId } });
  const now = new Date();
  const prefix = orderPrefix(outlet.code, now);
  const last = await tx.sale.findFirst({ where: { number: { startsWith: prefix } }, orderBy: { number: "desc" }, select: { number: true } });
  const seq = last ? Number(last.number.slice(prefix.length)) + 1 : 1;
  return orderNumber(outlet.code, now, seq);
}

/** Jalankan ulang jika nomor order bentrok karena dua tablet menyimpan bersamaan. */
async function withRetry<T>(fn: () => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn();
    } catch (e) {
      const dup = e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";
      if (!dup || attempt >= 4) throw e;
    }
  }
}

function fail(e: unknown): { ok: false; error: string } {
  return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan" };
}

function orderFields(input: OrderInput) {
  return {
    orderType: input.orderType || "Makan di Tempat",
    customerName: input.customerName?.trim() || null,
    kuah: input.kuah || null,
    level: input.level || null,
    note: input.note?.trim() || null,
  };
}

async function heldSale(id: string, outletId: string) {
  const sale = await db.sale.findFirst({ where: { id, outletId, status: "HELD" } });
  if (!sale) throw new Error("Order tersimpan tidak ditemukan atau sudah dibayar");
  return sale;
}

export async function holdOrder(input: OrderInput): Promise<Result<{ id: string; number: string }>> {
  try {
    const session = await requireSession();
    const { items, subtotal } = await priceLines(input.lines);
    const itemRows = items.map(({ productId, name, price, qty }) => ({ productId, name, price, qty }));
    const sale = await withRetry(() =>
      db.$transaction(async (tx) => {
        if (input.saleId) {
          await heldSale(input.saleId, session.outletId);
          await tx.saleItem.deleteMany({ where: { saleId: input.saleId } });
          return tx.sale.update({
            where: { id: input.saleId },
            data: { ...orderFields(input), subtotal, total: subtotal, items: { create: itemRows } },
          });
        }
        return tx.sale.create({
          data: {
            number: await nextNumber(tx, session.outletId),
            outletId: session.outletId,
            userId: session.userId,
            status: "HELD",
            ...orderFields(input),
            subtotal,
            total: subtotal,
            items: { create: itemRows },
          },
        });
      }),
    );
    return { ok: true, data: { id: sale.id, number: sale.number } };
  } catch (e) {
    return fail(e);
  }
}

export async function listHeldOrders(): Promise<HeldOrder[]> {
  const session = await requireSession();
  const sales = await db.sale.findMany({
    where: { outletId: session.outletId, status: "HELD" },
    orderBy: { createdAt: "asc" },
    include: { items: { include: { product: { select: { category: { select: { name: true } } } } } } },
  });
  return sales.map((s) => ({
    id: s.id,
    number: s.number,
    orderType: s.orderType,
    customerName: s.customerName,
    kuah: s.kuah,
    level: s.level,
    note: s.note,
    total: s.total,
    createdAt: s.createdAt.toISOString(),
    lines: s.items.map((i) => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, category: i.product.category.name })),
  }));
}

export async function deleteHeldOrder(id: string): Promise<Result<null>> {
  try {
    const session = await requireSession();
    await heldSale(id, session.outletId);
    await db.sale.update({ where: { id }, data: { status: "VOID" } });
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function checkout(input: OrderInput & { payments: PaymentEntry[] }): Promise<Result<ReceiptData>> {
  try {
    const session = await requireSession();
    const payments = input.payments.filter((p) => isPaymentMethod(p.method));
    const { items, subtotal } = await priceLines(input.lines);
    const err = validatePayments(subtotal, payments);
    if (err) throw new Error(err);
    const { change } = summarize(subtotal, payments);
    const itemRows = items.map(({ productId, name, price, qty }) => ({ productId, name, price, qty }));

    const sale = await withRetry(() =>
      db.$transaction(async (tx) => {
        const shift = await tx.shift.findFirst({ where: { outletId: session.outletId, closedAt: null }, orderBy: { openedAt: "desc" } });
        const data = {
          ...orderFields(input),
          status: "PAID" as const,
          userId: session.userId,
          shiftId: shift?.id ?? null,
          subtotal,
          total: subtotal,
          paidAt: new Date(),
          items: { create: itemRows },
          payments: { create: payments.map((p) => ({ method: p.method, amount: p.amount })) },
        };
        let saved;
        if (input.saleId) {
          await heldSale(input.saleId, session.outletId);
          await tx.saleItem.deleteMany({ where: { saleId: input.saleId } });
          saved = await tx.sale.update({ where: { id: input.saleId }, data });
        } else {
          saved = await tx.sale.create({ data: { ...data, number: await nextNumber(tx, session.outletId), outletId: session.outletId } });
        }
        for (const i of items.filter((x) => x.trackStock)) {
          await tx.product.update({ where: { id: i.productId }, data: { stock: { decrement: i.qty } } });
          await tx.stockMovement.create({ data: { productId: i.productId, type: "SALE", qty: -i.qty, reason: saved.number } });
        }
        return saved;
      }),
    );

    const outlet = await db.outlet.findUniqueOrThrow({ where: { id: session.outletId } });
    const paidAt = sale.paidAt ?? new Date();
    return {
      ok: true,
      data: {
        brand: outlet.brand,
        outlet: outlet.name,
        tagline: outlet.tagline,
        number: sale.number,
        date: paidAt.toLocaleString("id-ID", { timeZone: "Asia/Jakarta", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }),
        cashier: session.name,
        orderType: sale.orderType,
        customer: sale.customerName,
        kuah: sale.kuah,
        level: sale.level,
        note: sale.note,
        lines: items.map(({ name, qty, price }) => ({ name, qty, price })),
        total: sale.total,
        payments,
        change,
      },
    };
  } catch (e) {
    return fail(e);
  }
}
