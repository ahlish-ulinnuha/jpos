"use server";

import { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { orderNumber, orderPrefix } from "@/lib/order-number";
import { isPaymentMethod, validatePayments, type PaymentEntry } from "@/lib/payment";
import type { ReceiptData } from "@/lib/receipt";
import { saleToReceipt } from "@/lib/receipt-data";
import { LEVEL_EXTRA_SKU, levelExtraQty, ORDER_TYPES } from "@/lib/racikan";

export type OrderInput = {
  saleId?: string | null;
  lines: { productId: string; qty: number }[];
  orderType: string;
  customerName?: string;
  kuah?: string | null;
  rasa?: string | null;
  level?: string | null;
  note?: string;
};

export type HeldOrder = {
  id: string;
  number: string;
  orderType: string;
  customerName: string | null;
  kuah: string | null;
  rasa: string | null;
  level: string | null;
  note: string | null;
  total: number;
  createdAt: string;
  lines: { productId: string; name: string; price: number; qty: number; category: string }[];
};

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

/**
 * Ambil harga dari database (bukan dari tablet) dan hitung subtotal. Biaya level pedas di atas Level 3
 * selalu dihitung ulang di sini sebagai item Level++, jadi baris Level++ dari tablet diabaikan.
 */
async function priceLines(lines: OrderInput["lines"], level: string | null) {
  const clean = lines.filter((l) => Number.isInteger(l.qty) && l.qty > 0);
  if (!clean.length) throw new Error("Keranjang masih kosong");
  const products = await db.product.findMany({ where: { id: { in: clean.map((l) => l.productId) } } });
  const byId = new Map(products.map((p) => [p.id, p]));
  const items = clean.flatMap((l) => {
    const p = byId.get(l.productId);
    if (!p) throw new Error("Ada produk yang sudah tidak tersedia");
    if (p.sku === LEVEL_EXTRA_SKU) return [];
    return [{ productId: p.id, name: p.name, price: p.price, qty: l.qty, trackStock: p.trackStock }];
  });
  const extra = levelExtraQty(level);
  if (extra > 0) {
    const p = await db.product.findUnique({ where: { sku: LEVEL_EXTRA_SKU } });
    if (p) items.push({ productId: p.id, name: p.name, price: p.price, qty: extra, trackStock: false });
  }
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
    orderType: input.orderType || ORDER_TYPES[0],
    customerName: input.customerName?.trim() || null,
    kuah: input.kuah || null,
    rasa: input.rasa?.trim() || null,
    level: input.level?.trim().slice(0, 40) || null,
    note: input.note?.trim() || null,
  };
}

/** Transaksi hanya boleh dilakukan saat kasir sudah dibuka. */
async function requireOpenShift(tx: Prisma.TransactionClient | typeof db, outletId: string) {
  const shift = await tx.shift.findFirst({ where: { outletId, closedAt: null }, orderBy: { openedAt: "desc" } });
  if (!shift) throw new Error("Kasir belum dibuka. Buka Kasir dulu sebelum transaksi.");
  return shift;
}

async function heldSale(id: string, outletId: string) {
  const sale = await db.sale.findFirst({ where: { id, outletId, status: "HELD" } });
  if (!sale) throw new Error("Order tersimpan tidak ditemukan atau sudah dibayar");
  return sale;
}

export async function holdOrder(input: OrderInput): Promise<Result<{ id: string; number: string }>> {
  try {
    const session = await requireSession();
    await requireOpenShift(db, session.outletId);
    const { items, subtotal } = await priceLines(input.lines, orderFields(input).level);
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
    include: { items: { include: { product: { select: { sku: true, category: { select: { name: true } } } } } } },
  });
  return sales.map((s) => ({
    id: s.id,
    number: s.number,
    orderType: s.orderType,
    customerName: s.customerName,
    kuah: s.kuah,
    rasa: s.rasa,
    level: s.level,
    note: s.note,
    total: s.total,
    createdAt: s.createdAt.toISOString(),
    // Level++ dihitung otomatis dari level, jadi tidak dimuat ke keranjang.
    lines: s.items.filter((i) => i.product.sku !== LEVEL_EXTRA_SKU).map((i) => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, category: i.product.category.name })),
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
    const { items, subtotal } = await priceLines(input.lines, orderFields(input).level);
    const err = validatePayments(subtotal, payments);
    if (err) throw new Error(err);
    const itemRows = items.map(({ productId, name, price, qty }) => ({ productId, name, price, qty }));

    const sale = await withRetry(() =>
      db.$transaction(async (tx) => {
        const shift = await requireOpenShift(tx, session.outletId);
        const data = {
          ...orderFields(input),
          status: "PAID" as const,
          userId: session.userId,
          shiftId: shift.id,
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
    const full = await db.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { items: { include: { product: { select: { category: { select: { name: true, sortOrder: true, receiptSection: true } } } } } }, payments: true, user: { select: { name: true } } } });
    return { ok: true, data: saleToReceipt(full, outlet) };
  } catch (e) {
    return fail(e);
  }
}
