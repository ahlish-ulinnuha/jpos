"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { requireOwner, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { changeStock } from "@/lib/stock";
import { num } from "@/lib/money";
import { isPaymentMethod, NOTE_METHODS, PAYMENT_METHODS, paymentNote } from "@/lib/payment";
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

type Entry = { method: string; amount: number; note?: string | null };
const payLabel = (ps: Entry[]) => ps.map((p) => `${p.method} ${num(p.amount)}`).join(" + ");

/** Ganti pembayaran transaksi lunas dengan `entries` dan catat siapa yang mengubah dan menyetujui. */
async function applyPayment(sale: { id: string; total: number; paidAt: Date | null; payments: Entry[] }, entries: Entry[], by: string, approver: string, reason: string) {
  const before = payLabel(Object.entries(netPayments(sale)).map(([method, amount]) => ({ method, amount })));
  await db.$transaction([
    db.payment.deleteMany({ where: { saleId: sale.id } }),
    // Catatan QRIS lama ikut dipindah ke pembayaran baru dengan metode yang sama.
    db.payment.createMany({
      data: entries.map((p) => ({ saleId: sale.id, method: p.method, amount: p.amount, paidAt: sale.paidAt ?? new Date(), note: sale.payments.find((o) => o.method === p.method && o.note)?.note ?? null })),
    }),
    db.sale.update({
      where: { id: sale.id },
      data: {
        paymentChangedAt: new Date(),
        paymentChangedByName: by,
        paymentApprovedByName: approver,
        paymentChangeReason: reason,
        paymentBefore: before,
        paymentRequest: null,
        paymentRequestReason: null,
        paymentRequestedByName: null,
        paymentRequestedAt: null,
      },
    }),
  ]);
}

/** Isi permintaan yang tersimpan, atau null bila rusak. */
function parseRequest(v: string | null): Entry[] | null {
  try {
    const list = JSON.parse(v ?? "") as Entry[];
    return Array.isArray(list) && list.every((p) => isPaymentMethod(p.method) && Number.isInteger(p.amount) && p.amount > 0) ? list : null;
  } catch {
    return null;
  }
}

/**
 * Ubah metode pembayaran transaksi yang sudah lunas (misal tercatat Tunai padahal QRIS, atau dipecah QRIS + Tunai).
 * Nominal per metode harus pas dengan total (tanpa kembalian). Admin langsung tersimpan; kasir mengirim permintaan
 * yang harus disetujui Admin di halaman Penjualan.
 */
export async function changePayment(id: string, form: FormData) {
  const session = await requireSession();
  const self = `/penjualan/${id}`;
  const fail = (msg: string): never => redirect(`${self}?error=${encodeURIComponent(msg)}`);
  const reason = String(form.get("payReason") ?? "").trim().slice(0, 200);
  if (!reason) fail("Tulis alasan perubahan metode pembayaran");
  const entries = PAYMENT_METHODS.map((method) => ({ method, amount: Number(String(form.get(`amt:${method}`) ?? "").replace(/\D/g, "")) || 0 })).filter((p) => p.amount > 0);
  if (entries.length === 0) fail("Isi nominal minimal satu metode pembayaran");
  const sale = await db.sale.findFirst({ where: { id, outletId: session.outletId, status: "PAID" }, include: { payments: true } });
  if (!sale) fail("Transaksi tidak ditemukan atau sudah dibatalkan");
  const sum = entries.reduce((a, p) => a + p.amount, 0);
  if (sum !== sale!.total) fail(`Jumlah pembayaran ${num(sum)} harus sama dengan total ${num(sale!.total)}`);
  if (payLabel(Object.entries(netPayments(sale!)).map(([method, amount]) => ({ method, amount }))) === payLabel(entries)) fail("Metode pembayaran tidak berubah");
  if (session.role === "OWNER") {
    await applyPayment(sale!, entries, session.name, session.name, reason);
    revalidatePath("/penjualan");
    redirect(`${self}?ok=${encodeURIComponent(`Metode pembayaran diubah: ${payLabel(entries)}`)}`);
  }
  await db.sale.update({
    where: { id },
    data: { paymentRequest: JSON.stringify(entries), paymentRequestReason: reason, paymentRequestedByName: session.name, paymentRequestedAt: new Date() },
  });
  revalidatePath("/penjualan");
  redirect(`${self}?ok=${encodeURIComponent("Permintaan ubah pembayaran dikirim. Menunggu persetujuan Admin di halaman Penjualan.")}`);
}

/** Admin menyetujui (atau menolak) permintaan ubah pembayaran dari kasir. */
export async function decidePayment(id: string, approve: boolean) {
  const session = await requireOwner();
  const sale = await db.sale.findFirst({ where: { id, outletId: session.outletId, paymentRequest: { not: null } }, include: { payments: true } });
  if (!sale) redirect(`/penjualan?error=${encodeURIComponent("Permintaan tidak ditemukan atau sudah diproses")}`);
  const entries = parseRequest(sale!.paymentRequest);
  const clear = { paymentRequest: null, paymentRequestReason: null, paymentRequestedByName: null, paymentRequestedAt: null };
  if (!approve || !entries || sale!.status !== "PAID" || entries.reduce((a, p) => a + p.amount, 0) !== sale!.total) {
    await db.sale.update({ where: { id }, data: clear });
    revalidatePath("/penjualan");
    redirect(`/penjualan?${approve ? "error" : "ok"}=${encodeURIComponent(approve ? `Permintaan ${sale!.number} tidak bisa diterapkan (transaksi berubah), jadi dihapus` : `Permintaan ${sale!.number} ditolak`)}`);
  }
  await applyPayment(sale!, entries!, sale!.paymentRequestedByName ?? "Kasir", session.name, sale!.paymentRequestReason ?? "");
  revalidatePath("/penjualan");
  redirect(`/penjualan?ok=${encodeURIComponent(`Pembayaran ${sale!.number} diubah: ${payLabel(entries!)}`)}`);
}

/** Ubah catatan QRIS transaksi lunas (semua peran), misal untuk menandai outlet atau nama pengirim. */
export async function setQrisNote(id: string, form: FormData) {
  const session = await requireSession();
  const sale = await db.sale.findFirst({ where: { id, outletId: session.outletId }, select: { id: true } });
  if (!sale) redirect("/penjualan");
  await db.payment.updateMany({ where: { saleId: id, method: { in: [...NOTE_METHODS] } }, data: { note: paymentNote("QRIS", form.get("note")) } });
  revalidatePath("/penjualan");
  redirect(`/penjualan/${id}?ok=${encodeURIComponent("Catatan QRIS disimpan")}`);
}
