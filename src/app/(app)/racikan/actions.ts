"use server";

import { OptionType, Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";

/** Jenis racikan yang bisa diatur Owner dari halaman ini. */
const EDITABLE: OptionType[] = [OptionType.KUAH, OptionType.RASA, OptionType.LEVEL];

function back(key: "ok" | "error", msg: string): never {
  redirect(`/racikan?${key}=${encodeURIComponent(msg)}`);
}

function readForm(form: FormData) {
  const name = String(form.get("name") ?? "").trim().slice(0, 40);
  const sortOrder = Math.max(0, Math.min(999, Math.round(Number(form.get("sortOrder") ?? 0)) || 0));
  return { name, sortOrder, active: form.get("active") === "on" };
}

async function save(run: () => Promise<unknown>, name: string) {
  try {
    await run();
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back("error", `"${name}" sudah ada`);
    throw e;
  }
  revalidatePath("/kasir");
  revalidatePath("/racikan");
}

export async function addOption(form: FormData) {
  await requireOwner();
  const type = String(form.get("type")) as OptionType;
  if (!EDITABLE.includes(type)) back("error", "Jenis pilihan tidak dikenal");
  const { name, sortOrder } = readForm(form);
  if (!name) back("error", "Isi nama pilihan dulu");
  await save(() => db.orderOption.create({ data: { type, name, sortOrder, active: true } }), name);
  back("ok", `"${name}" ditambahkan`);
}

export async function updateOption(id: string, form: FormData) {
  await requireOwner();
  const { name, sortOrder, active } = readForm(form);
  if (!name) back("error", "Nama pilihan tidak boleh kosong");
  await save(() => db.orderOption.update({ where: { id, type: { in: EDITABLE } }, data: { name, sortOrder, active } }), name);
  back("ok", `"${name}" disimpan`);
}

/** Order lama menyimpan nama kuah/rasa/level sebagai teks, jadi menghapus pilihan tidak mengubah riwayat. */
export async function deleteOption(id: string) {
  await requireOwner();
  const o = await db.orderOption.delete({ where: { id, type: { in: EDITABLE } } });
  revalidatePath("/kasir");
  back("ok", `"${o.name}" dihapus`);
}
