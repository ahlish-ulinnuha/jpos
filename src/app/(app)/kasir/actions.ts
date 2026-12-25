"use server";

import { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { callNumberFor, todayJakarta } from "@/lib/dates";
import { orderNumber } from "@/lib/order-number";
import { isPaymentMethod, paymentNote, validatePayments, type PaymentEntry } from "@/lib/payment";
import type { ReceiptData } from "@/lib/receipt";
import { saleToReceipt } from "@/lib/receipt-data";
import { pointsFor } from "@/lib/customer";
import { changeStock } from "@/lib/stock";
import { LEVEL_EXTRA_SKU, levelExtraQty, ORDER_TYPES } from "@/lib/racikan";
import { BONUS_NOTE, evaluatePromo, toPromoRule } from "@/lib/promo";

export type OrderInput = {
  saleId?: string | null;
  lines: { productId: string; qty: number; note?: string | null }[];
  orderType: string;
  customerName?: string;
  /** Pelanggan terdaftar yang dipilih di kasir, untuk mencatat poin. */
  customerId?: string | null;
  kuah?: string | null;
  rasa?: string | null;
  level?: string | null;
  extraKencur?: boolean;
  note?: string;
  /** Promo yang terpakai di kasir (otomatis atau dipilih kasir). */
  promoId?: string | null;
  /** Pakai nomor panggil yang sama dengan order ini (pelanggan yang sama, racikan beda). */
  callOfId?: string | null;
};

export type HeldOrder = {
  id: string;
  number: string;
  callNumber: number | null;
  callPart: number | null;
  orderType: string;
  customerName: string | null;
  customer: { id: string; name: string; phone: string | null; points: number } | null;
  kuah: string | null;
  rasa: string | null;
  level: string | null;
  extraKencur: boolean;
  note: string | null;
  promoId: string | null;
  total: number;
  createdAt: string;
  /** Nama kasir yang sedang membuka order ini di tablet lain, bila ada. */
  lockedBy: string | null;
  lines: { productId: string; name: string; price: number; qty: number; category: string; note?: string | null }[];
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
    return [{ productId: p.id, name: p.name, price: p.price, qty: l.qty, trackStock: p.trackStock, note: l.note?.trim().slice(0, 100) || null }];
  });
  const extra = levelExtraQty(level);
  if (extra > 0) {
    const p = await db.product.findUnique({ where: { sku: LEVEL_EXTRA_SKU } });
    if (p) items.push({ productId: p.id, name: p.name, price: p.price, qty: extra, trackStock: false, note: null });
  }
  const subtotal = items.reduce((a, i) => a + i.price * i.qty, 0);
  return { items, subtotal };
}

type PricedItem = Awaited<ReturnType<typeof priceLines>>["items"][number];

/**
 * Hitung ulang promo di server. Saat bayar promo yang tidak berlaku lagi ditolak; saat simpan order
 * promo itu dilewati saja. Bonus produk ditambahkan sebagai item seharga Rp 0.
 */
async function applyPromo(outletId: string, items: PricedItem[], subtotal: number, promoId: string | null | undefined, strict: boolean) {
  const none = { items, discount: 0, total: subtotal, promoId: null as string | null, promoName: null as string | null };
  if (!promoId) return none;
  const row = await db.promo.findFirst({ where: { id: promoId, active: true } });
  if (!row) {
    if (strict) throw new Error("Promo sudah tidak aktif. Pilih ulang promo di keranjang.");
    return none;
  }
  const res = evaluatePromo(toPromoRule(row), items, outletId);
  if (!res.ok) {
    if (strict) throw new Error(`Promo ${row.name} tidak berlaku: ${res.reason}`);
    return none;
  }
  let all = items;
  if (res.bonusQty > 0 && row.bonusProductId) {
    const p = await db.product.findUnique({ where: { id: row.bonusProductId } });
    if (p) all = [...items, { productId: p.id, name: p.name, price: 0, qty: res.bonusQty, trackStock: p.trackStock, note: BONUS_NOTE }];
  }
  const discount = Math.min(res.discount, subtotal);
  return { items: all, discount, total: subtotal - discount, promoId: row.id, promoName: row.name };
}

/** Nomor invoice baru: SBJ<outlet><kasir><unix>, contoh SBJGGK11797079238. `bump` menggeser detik bila bentrok. */
async function nextNumber(tx: Prisma.TransactionClient, outletId: string, userId: string, bump: number) {
  const [outlet, user] = await Promise.all([
    tx.outlet.findUniqueOrThrow({ where: { id: outletId }, select: { code: true } }),
    tx.user.findUniqueOrThrow({ where: { id: userId }, select: { code: true } }),
  ]);
  return orderNumber(outlet.code, user.code, new Date(), bump);
}

/**
 * Nomor panggil berikutnya di outlet ini untuk hari ini: urutan harian mulai dari 1, dan nomor yang dicetak
 * berputar sesuai batas mesin panggil (misal 1-20, lalu kembali ke 1). Bentrok ditangani withRetry.
 */
async function nextCall(tx: Prisma.TransactionClient, outletId: string, callOfId?: string | null) {
  const callDate = todayJakarta();
  // Pesanan tambahan: nomor sama dengan order pertama, tanpa memakai urutan baru.
  const origin = callOfId
    ? await tx.sale.findFirst({ where: { id: callOfId, outletId, callDate, callNumber: { not: null } }, select: { id: true, callOfId: true, callNumber: true } })
    : null;
  if (origin) {
    const root = origin.callOfId ?? origin.id;
    const parts = await tx.sale.count({ where: { callOfId: root } });
    return { callDate, callSeq: null, callNumber: origin.callNumber, callOfId: root, callPart: parts + 2 };
  }
  const [last, outlet] = await Promise.all([
    tx.sale.aggregate({ where: { outletId, callDate }, _max: { callSeq: true } }),
    tx.outlet.findUniqueOrThrow({ where: { id: outletId }, select: { callMax: true } }),
  ]);
  const callSeq = (last._max.callSeq ?? 0) + 1;
  return { callDate, callSeq, callNumber: callNumberFor(callSeq, outlet.callMax) };
}

/** Jalankan ulang jika nomor order bentrok (kasir yang sama menyimpan di detik yang sama). */
async function withRetry<T>(fn: (attempt: number) => Promise<T>): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await fn(attempt);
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
  const customerName = input.customerName?.trim().slice(0, 40);
  if (!customerName) throw new Error("Isi nama pembeli dulu");
  return {
    orderType: input.orderType || ORDER_TYPES[0],
    customerName,
    customerId: input.customerId || null,
    kuah: input.kuah || null,
    rasa: input.rasa?.trim() || null,
    level: input.level?.trim().slice(0, 40) || null,
    extraKencur: !!input.extraKencur,
    note: input.note?.trim() || null,
  };
}

/** Transaksi hanya boleh dilakukan saat kasir sudah dibuka. */
async function requireOpenShift(tx: Prisma.TransactionClient | typeof db, outletId: string) {
  const shift = await tx.shift.findFirst({ where: { outletId, closedAt: null }, orderBy: { openedAt: "desc" } });
  if (!shift) throw new Error("Kasir belum dibuka. Buka Kasir dulu sebelum transaksi.");
  return shift;
}

/** Kunci order tersimpan berlaku 10 menit sejak dibuka; setelah itu dianggap ditinggal. */
const LOCK_MS = 10 * 60 * 1000;
const lockCutoff = () => new Date(Date.now() - LOCK_MS);

type LockInfo = { lockedById: string | null; lockedByName: string | null; lockedAt: Date | null };
/** Nama kasir lain yang masih memegang kunci order, atau null bila bebas. */
function lockedByOther(sale: LockInfo, userId: string): string | null {
  if (!sale.lockedById || sale.lockedById === userId || !sale.lockedAt || sale.lockedAt < lockCutoff()) return null;
  return sale.lockedByName ?? "kasir lain";
}
const noLock = { lockedById: null, lockedByName: null, lockedAt: null };

async function heldSale(id: string, outletId: string, userId: string) {
  const sale = await db.sale.findFirst({ where: { id, outletId, status: "HELD" } });
  if (!sale) throw new Error("Order tersimpan tidak ditemukan atau sudah dibayar");
  const other = lockedByOther(sale, userId);
  if (other) throw new Error(`Order ${sale.number} sedang dibuka oleh ${other} di tablet lain`);
  return sale;
}

/** Tandai order tersimpan sedang dibuka di tablet ini, agar tablet lain tidak mengubahnya bersamaan. */
export async function claimHeldOrder(id: string): Promise<Result<null>> {
  try {
    const session = await requireSession();
    const res = await db.sale.updateMany({
      where: {
        id,
        outletId: session.outletId,
        status: "HELD",
        OR: [{ lockedById: null }, { lockedById: session.userId }, { lockedAt: null }, { lockedAt: { lt: lockCutoff() } }],
      },
      data: { lockedById: session.userId, lockedByName: session.name, lockedAt: new Date() },
    });
    if (!res.count) await heldSale(id, session.outletId, session.userId);
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

/** Lepas kunci saat keranjang dikosongkan tanpa disimpan atau dibayar. */
export async function releaseHeldOrder(id: string): Promise<void> {
  const session = await requireSession();
  await db.sale.updateMany({ where: { id, outletId: session.outletId, lockedById: session.userId }, data: noLock });
}

export async function holdOrder(input: OrderInput): Promise<Result<{ id: string; number: string }>> {
  try {
    const session = await requireSession();
    await requireOpenShift(db, session.outletId);
    const priced = await priceLines(input.lines, orderFields(input).level);
    const { subtotal } = priced;
    const promo = await applyPromo(session.outletId, priced.items, subtotal, input.promoId, false);
    const itemRows = promo.items.map(({ productId, name, price, qty, note }) => ({ productId, name, price, qty, note }));
    const money = { subtotal, discount: promo.discount, total: promo.total, promoId: promo.promoId, promoName: promo.promoName };
    const sale = await withRetry((attempt) =>
      db.$transaction(async (tx) => {
        if (input.saleId) {
          await heldSale(input.saleId, session.outletId, session.userId);
          await tx.saleItem.deleteMany({ where: { saleId: input.saleId } });
          return tx.sale.update({
            where: { id: input.saleId },
            data: { ...orderFields(input), ...noLock, ...money, items: { create: itemRows } },
          });
        }
        return tx.sale.create({
          data: {
            number: await nextNumber(tx, session.outletId, session.userId, attempt),
            ...(await nextCall(tx, session.outletId, input.callOfId)),
            outletId: session.outletId,
            userId: session.userId,
            status: "HELD",
            ...orderFields(input),
            ...money,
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

/** Order terakhir hari ini di outlet ini yang punya nomor panggil, untuk pesanan tambahan dengan nomor sama. */
export async function lastCallOrder(): Promise<{ id: string; callNumber: number; customerName: string | null } | null> {
  const session = await requireSession();
  const s = await db.sale.findFirst({
    where: { outletId: session.outletId, callDate: todayJakarta(), callNumber: { not: null }, status: { not: "VOID" } },
    orderBy: { createdAt: "desc" },
    select: { id: true, callNumber: true, customerName: true },
  });
  return s ? { id: s.id, callNumber: s.callNumber!, customerName: s.customerName } : null;
}

export async function listHeldOrders(): Promise<HeldOrder[]> {
  const session = await requireSession();
  const sales = await db.sale.findMany({
    where: { outletId: session.outletId, status: "HELD" },
    orderBy: { createdAt: "asc" },
    include: {
      items: { include: { product: { select: { sku: true, category: { select: { name: true } } } } } },
      customer: { select: { id: true, name: true, phone: true, points: true } },
    },
  });
  return sales.map((s) => ({
    id: s.id,
    number: s.number,
    callNumber: s.callNumber,
    callPart: s.callPart,
    orderType: s.orderType,
    customerName: s.customerName,
    customer: s.customer,
    kuah: s.kuah,
    rasa: s.rasa,
    level: s.level,
    extraKencur: s.extraKencur,
    note: s.note,
    promoId: s.promoId,
    total: s.total,
    createdAt: s.createdAt.toISOString(),
    lockedBy: lockedByOther(s, session.userId),
    // Level++ dihitung otomatis dari level, jadi tidak dimuat ke keranjang.
    // Bonus promo juga dihitung ulang dari promo, jadi tidak dimuat ke keranjang.
    lines: s.items.filter((i) => i.product.sku !== LEVEL_EXTRA_SKU && !(i.price === 0 && i.note === BONUS_NOTE)).map((i) => ({ productId: i.productId, name: i.name, price: i.price, qty: i.qty, category: i.product.category.name, note: i.note })),
  }));
}

export async function deleteHeldOrder(id: string): Promise<Result<null>> {
  try {
    const session = await requireSession();
    await heldSale(id, session.outletId, session.userId);
    await db.sale.update({ where: { id }, data: { status: "VOID", ...noLock } });
    return { ok: true, data: null };
  } catch (e) {
    return fail(e);
  }
}

export async function checkout(input: OrderInput & { payments: PaymentEntry[] }): Promise<Result<ReceiptData>> {
  try {
    const session = await requireSession();
    const payments = input.payments.filter((p) => isPaymentMethod(p.method));
    const priced = await priceLines(input.lines, orderFields(input).level);
    const { subtotal } = priced;
    const promo = await applyPromo(session.outletId, priced.items, subtotal, input.promoId, true);
    const items = promo.items;
    const err = validatePayments(promo.total, payments);
    if (err) throw new Error(err);
    const itemRows = items.map(({ productId, name, price, qty, note }) => ({ productId, name, price, qty, note }));

    const sale = await withRetry((attempt) =>
      db.$transaction(async (tx) => {
        const shift = await requireOpenShift(tx, session.outletId);
        const data = {
          ...orderFields(input),
          status: "PAID" as const,
          ...noLock,
          userId: session.userId,
          shiftId: shift.id,
          subtotal,
          discount: promo.discount,
          total: promo.total,
          promoId: promo.promoId,
          promoName: promo.promoName,
          paidAt: new Date(),
          items: { create: itemRows },
          payments: { create: payments.map((p) => ({ method: p.method, amount: p.amount, note: paymentNote(p.method, p.note) })) },
        };
        let saved;
        if (input.saleId) {
          await heldSale(input.saleId, session.outletId, session.userId);
          await tx.saleItem.deleteMany({ where: { saleId: input.saleId } });
          saved = await tx.sale.update({ where: { id: input.saleId }, data });
        } else {
          saved = await tx.sale.create({ data: { ...data, number: await nextNumber(tx, session.outletId, session.userId, attempt), ...(await nextCall(tx, session.outletId, input.callOfId)), outletId: session.outletId } });
        }
        // Poin pelanggan terdaftar: setiap kelipatan Rp sesuai Pengaturan dapat 1 poin.
        if (saved.customerId) {
          const { pointEvery } = await tx.outlet.findUniqueOrThrow({ where: { id: session.outletId }, select: { pointEvery: true } });
          const earned = pointsFor(promo.total, pointEvery);
          if (earned > 0) {
            await tx.customer.update({ where: { id: saved.customerId }, data: { points: { increment: earned } } });
            saved = await tx.sale.update({ where: { id: saved.id }, data: { pointsEarned: earned } });
          }
        }
        for (const i of items.filter((x) => x.trackStock)) {
          await changeStock(tx, session.outletId, i.productId, -i.qty, "SALE", saved.number);
        }
        return saved;
      }),
    );

    const outlet = await db.outlet.findUniqueOrThrow({ where: { id: session.outletId } });
    const full = await db.sale.findUniqueOrThrow({ where: { id: sale.id }, include: { items: { include: { product: { select: { category: { select: { name: true, sortOrder: true, receiptSection: true } } } } } }, payments: true, user: { select: { name: true } }, customer: { select: { points: true } } } });
    return { ok: true, data: saleToReceipt(full, outlet) };
  } catch (e) {
    return fail(e);
  }
}
