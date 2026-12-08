"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseCategoryForm } from "@/lib/forms";

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

export async function saveCategory(id: string | null, form: FormData) {
  await requireOwner();
  const self = id ? `/kategori/${id}` : "/kategori/baru";
  const parsed = parseCategoryForm(form);
  if (!parsed.ok) back(self, "error", parsed.error);
  const data = parsed.data;
  try {
    if (id) await db.category.update({ where: { id }, data });
    else await db.category.create({ data });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") back(self, "error", `Kategori "${data.name}" sudah ada`);
    throw e;
  }
  revalidatePath("/kasir");
  back("/kategori", "ok", `Kategori "${data.name}" disimpan`);
}
