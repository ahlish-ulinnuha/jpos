"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { CODE_RE, normCode } from "@/lib/order-number";
import { cleanTiers } from "@/lib/customer";

const MAX_LINES = 8;
const LOCK_CHOICES = [0, 1, 2, 3, 5, 10, 15, 30];

/** Rapikan isian teks struk: buang spasi di ujung baris, batasi jumlah baris. Kosong = pakai bawaan. */
function cleanText(v: FormDataEntryValue | null, maxLines = MAX_LINES, keepBlank = true): string | null {
  const lines = String(v ?? "")
    .replace(/\r/g, "")
    .split("\n")
    .map((l) => l.trimEnd().slice(0, 64))
    .filter((l) => keepBlank || l.trim());
  while (lines.length && !lines[lines.length - 1]) lines.pop();
  while (lines.length && !lines[0]) lines.shift();
  return lines.length ? lines.slice(0, maxLines).join("\n") : null;
}

/** Rp belanja per 1 poin; kosong atau 0 = poin mati. */
function pointEvery(v: FormDataEntryValue | null): number {
  const n = Number(String(v ?? "").replace(/\D/g, ""));
  return Number.isInteger(n) && n > 0 ? Math.min(n, 100_000_000) : 0;
}

export async function saveReceiptSettings(form: FormData) {
  const session = await requireOwner();
  const sectionIds = form.getAll("section").map(String);
  const code = normCode(form.get("outletCode"));
  if (!CODE_RE.test(code)) redirect(`/pengaturan?error=${encodeURIComponent("Kode outlet harus 2 huruf/angka, contoh GG")}`);
  const taken = await db.outlet.findFirst({ where: { code, NOT: { id: session.outletId } }, select: { name: true } });
  if (taken) redirect(`/pengaturan?error=${encodeURIComponent(`Kode outlet ${code} sudah dipakai ${taken.name}`)}`);
  await db.$transaction([
    db.outlet.update({
      where: { id: session.outletId },
      data: {
        code,
        receiptHeader: cleanText(form.get("receiptHeader")),
        receiptFooter: cleanText(form.get("receiptFooter")),
        receiptMessages: cleanText(form.get("receiptMessages"), 50, false),
        pointEvery: pointEvery(form.get("pointEvery")),
        pointMode: form.get("pointMode") === "TIER" ? "TIER" : "EVERY",
        pointTiers: cleanTiers(
          form.getAll("tierMin").map((m, i) => ({ min: pointEvery(m), points: pointEvery(form.getAll("tierPoints")[i] ?? null) })),
        ),
        kasirCanHideProducts: form.get("kasirCanHideProducts") === "on",
        autoLockMinutes: LOCK_CHOICES.includes(Number(form.get("autoLockMinutes"))) ? Number(form.get("autoLockMinutes")) : 5,
      },
    }),
    db.category.updateMany({ where: { id: { in: sectionIds } }, data: { receiptSection: true } }),
    db.category.updateMany({ where: { id: { notIn: sectionIds } }, data: { receiptSection: false } }),
  ]);
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?ok=${encodeURIComponent("Pengaturan disimpan")}`);
}
