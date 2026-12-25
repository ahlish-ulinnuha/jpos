"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { checkLogo } from "@/lib/logo";
import { CODE_RE, normCode } from "@/lib/order-number";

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
        receiptSectionsFirst: form.get("receiptSectionsFirst") === "top",
        receiptMainTitle: String(form.get("receiptMainTitle") ?? "").trim().slice(0, 30) || null,
        pointEvery: pointEvery(form.get("pointEvery")),
        kasirCanHideProducts: form.get("kasirCanHideProducts") === "on",
        kasirCanAddProducts: form.get("kasirCanAddProducts") === "on",
        callMax: Math.min(999, Math.max(0, Math.floor(Number(String(form.get("callMax") ?? "").replace(/\D/g, "")) || 0))),
        callTitle: String(form.get("callTitle") ?? "").trim().slice(0, 32) || null,
        // Kalimat kosong disimpan "" (tanpa kalimat), beda dengan null (kalimat bawaan).
        callNote: String(form.get("callNote") ?? "").trim().slice(0, 64),
        autoLockMinutes: LOCK_CHOICES.includes(Number(form.get("autoLockMinutes"))) ? Number(form.get("autoLockMinutes")) : 5,
      },
    }),
    db.category.updateMany({ where: { id: { in: sectionIds } }, data: { receiptSection: true } }),
    db.category.updateMany({ where: { id: { notIn: sectionIds } }, data: { receiptSection: false } }),
  ]);
  revalidatePath("/pengaturan");
  redirect(`/pengaturan?ok=${encodeURIComponent("Pengaturan disimpan")}`);
}

/** Simpan logo struk outlet ini (sudah diubah jadi hitam-putih di browser). */
export async function saveReceiptLogo(logo: { width: number; height: number; bits: string; png: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const session = await requireOwner();
  const error = checkLogo(logo);
  if (error) return { ok: false, error };
  if (typeof logo.png !== "string" || !logo.png.startsWith("data:image/png;base64,") || logo.png.length > 400_000)
    return { ok: false, error: "Gambar pratinjau rusak" };
  const data = { width: logo.width, height: logo.height, bits: logo.bits, png: logo.png };
  await db.receiptLogo.upsert({ where: { outletId: session.outletId }, create: { outletId: session.outletId, ...data }, update: data });
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function deleteReceiptLogo(): Promise<void> {
  const session = await requireOwner();
  await db.receiptLogo.deleteMany({ where: { outletId: session.outletId } });
  revalidatePath("/", "layout");
}
