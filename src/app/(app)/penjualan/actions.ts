"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { changeStock } from "@/lib/stock";
import { num } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/payment";
import { netPayments } from "@/lib/report";

/** Owner aktif yang PIN-nya cocok, untuk persetujuan admin. */
async function approvingOwner(pin: string): Promise<string | null> {
  if (!/^\d{6}$/.test(pin)) return null;
  const owners = await db.user.findMany({ where: { active: true, role: "OWNER" }, select: { name: true, pinHash: true } });
  for (const o of owners) if (await bcrypt.compare(pin, o.pinHash)) return o.name;
  // Jeda singkat agar tebakan PIN beruntun lebih lambat.
  await new Promise((r) => setTimeout(r, 400));
  return null;
}

/**
 * Batalkan transaksi yang sudah dibayar. Owner bisa langsung; kasir perlu persetujuan admin, yaitu PIN
 * salah satu Owner diketik di tablet saat itu juga.
 */
export async function voidSale(id: string, form: FormData) {
  const session = await requireSession();
  const reason = String(form.get("reason") ?? "").trim().slice(0, 200);
  const self = `/penjualan/${id}`;
  if (!reason) redirect(`${self}?error=${encodeURIComponent("Tulis alasan pembatalan")}`);
  let approver = session.name;
  if (session.role !== "OWNER") {
    const ok = await approvingOwner(String(form.get("adminPin") ?? "").trim());
    if (!ok) redirect(`${self}?error=${encodeURIComponent("PIN admin salah. Minta Admin mengetik PIN-nya untuk menyetujui pembatalan.")}`);
    approver = ok;
  }
  await db.$transaction(async (tx) => {
    const sale = await tx.sale.findFirst({ where: { id, outletId: session.outletId, status: "PAID" }, include: { items: { include: { product: true } } } });
    if (!sale) throw new Error("Transaksi tidak ditemukan atau sudah dibatalkan");
    await tx.sale.update({ where: { id }, data: { status: "VOID", voidedAt: new Date(), voidReason: reason, voidedByName: session.name, voidApprovedByName: approver } });
    // Poin yang didapat dari transaksi ini ditarik lagi.
    if (sale.customerId && sale.pointsEarned > 0) {
      await tx.customer.update({ where: { id: sale.customerId }, data: { points: { decrement: sale.pointsEarned } } });
      await tx.customer.updateMany({ where: { id: sale.customerId, points: { lt: 0 } }, data: { points: 0 } });
    }
    for (const i of sale.items.filter((x) => x.product.trackStock)) {
      await changeStock(tx, session.outletId, i.productId, i.qty, "ADJUSTMENT", `Batal ${sale.number}`);
    }
  });
  revalidatePath("/penjualan");
  redirect(`${self}?ok=${encodeURIComponent("Transaksi dibatalkan")}`);
}

/**
 * Tandai (atau batalkan tanda) transaksi lunas yang sudah diinput manual ke majoo. Semua peran boleh,
 * karena kasir yang biasanya menginput ulang ke majoo.
 */
export async function setMajoo(ids: string[], on: boolean) {
  const session = await requireSession();
  if (ids.length === 0) return;
  await db.sale.updateMany({
    where: { id: { in: ids.slice(0, 1000) }, outletId: session.outletId, status: "PAID", ...(on ? { majooAt: null } : {}) },
    data: on ? { majooAt: new Date(), majooByName: session.name } : { majooAt: null, majooByName: null },
  });
  revalidatePath("/penjualan");
}

/**
 * Ubah metode pembayaran transaksi yang sudah lunas (misal tercatat Tunai padahal QRIS, atau dipecah QRIS + Tunai).
 * Nominal per metode harus pas dengan total (tanpa kembalian). Admin bisa langsung; kasir perlu PIN Admin.
 */
export async function changePayment(id: string, form: FormData) {
  const session = await requireSession();
  const self = `/penjualan/${id}`;
  const fail = (msg: string): never => redirect(`${self}?error=${encodeURIComponent(msg)}`);
  const reason = String(form.get("payReason") ?? "").trim().slice(0, 200);
  if (!reason) fail("Tulis alasan perubahan metode pembayaran");
  const entries = PAYMENT_METHODS.map((method) => ({ method, amount: Number(String(form.get(`amt:${method}`) ?? "").replace(/\D/g, "")) || 0 })).filter((p) => p.amount > 0);
  if (entries.length === 0) fail("Isi nominal minimal satu metode pembayaran");
  let approver = session.name;
  if (session.role !== "OWNER") {
    const ok = await approvingOwner(String(form.get("payPin") ?? "").trim());
    if (!ok) fail("PIN admin salah. Minta Admin mengetik PIN-nya untuk menyetujui perubahan pembayaran.");
    approver = ok!;
  }
  const sale = await db.sale.findFirst({ where: { id, outletId: session.outletId, status: "PAID" }, include: { payments: true } });
  if (!sale) fail("Transaksi tidak ditemukan atau sudah dibatalkan");
  const sum = entries.reduce((a, p) => a + p.amount, 0);
  if (sum !== sale!.total) fail(`Jumlah pembayaran ${num(sum)} harus sama dengan total ${num(sale!.total)}`);
  const label = (ps: { method: string; amount: number }[]) => ps.map((p) => `${p.method} ${num(p.amount)}`).join(" + ");
  const before = label(Object.entries(netPayments(sale!)).map(([method, amount]) => ({ method, amount })));
  if (before === label(entries)) fail("Metode pembayaran tidak berubah");
  await db.$transaction([
    db.payment.deleteMany({ where: { saleId: id } }),
    db.payment.createMany({ data: entries.map((p) => ({ saleId: id, method: p.method, amount: p.amount, paidAt: sale!.paidAt ?? new Date() })) }),
    db.sale.update({
      where: { id },
      data: { paymentChangedAt: new Date(), paymentChangedByName: session.name, paymentApprovedByName: approver, paymentChangeReason: reason, paymentBefore: before },
    }),
  ]);
  revalidatePath("/penjualan");
  redirect(`${self}?ok=${encodeURIComponent(`Metode pembayaran diubah: ${label(entries)}`)}`);
}
