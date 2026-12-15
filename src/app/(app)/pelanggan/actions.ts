"use server";

import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner, requireSession } from "@/lib/auth";
import { newCustomerCode, normPhone, parseCustomerRows } from "@/lib/customer";
import { db } from "@/lib/db";

export type CustomerHit = {
  id: string;
  name: string;
  phone: string | null;
  points: number;
  /** Jumlah transaksi lunas di JPOS dan tanggal terakhirnya (ISO), bila diketahui. */
  visits?: number;
  lastVisit?: string | null;
};

/** Riwayat belanja atas nama yang sama tapi tanpa pelanggan terdaftar. */
export type NameHistory = { visits: number; lastVisit: string | null };

export type CustomerSearch = { hits: CustomerHit[]; byName: NameHistory | null };

type Result<T> = { ok: true; data: T } | { ok: false; error: string };

function back(path: string, key: "ok" | "error", msg: string): never {
  redirect(`${path}?${key}=${encodeURIComponent(msg)}`);
}

const phoneTaken = (e: unknown) => e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002";

/** Buat pelanggan baru dengan kode acak; ulangi bila kode kebetulan sudah ada. */
async function createCustomer(data: Omit<Prisma.CustomerCreateInput, "code">) {
  for (let attempt = 0; ; attempt++) {
    try {
      return await db.customer.create({ data: { ...data, code: newCustomerCode() } });
    } catch (e) {
      const target = e instanceof Prisma.PrismaClientKnownRequestError ? String(e.meta?.target ?? "") : "";
      if (!phoneTaken(e) || !target.includes("code") || attempt >= 4) throw e;
    }
  }
}

/** Cari pelanggan dari nama atau nomor HP, untuk dipilih di kasir. */
export async function searchCustomers(q: string): Promise<CustomerSearch> {
  await requireSession();
  const term = q.trim().slice(0, 40);
  if (term.length < 2) return { hits: [], byName: null };
  const digits = term.replace(/\D/g, "");
  const phone = digits.length >= 3 ? (normPhone(digits) ?? digits.replace(/^62/, "0")) : null;
  const [found, byName] = await Promise.all([
    db.customer.findMany({
      where: {
        OR: [{ name: { contains: term, mode: "insensitive" } }, ...(phone ? [{ phone: { contains: phone.length >= 8 ? phone : digits } }] : [])],
      },
      orderBy: [{ points: "desc" }, { name: "asc" }],
      take: 8,
      select: { id: true, name: true, phone: true, points: true },
    }),
    // Pembeli yang hanya ditulis namanya (tidak terdaftar) tetap terlihat sebagai pelanggan lama.
    db.sale.aggregate({
      where: { status: "PAID", customerId: null, customerName: { equals: term, mode: "insensitive" } },
      _count: { _all: true },
      _max: { paidAt: true },
    }),
  ]);
  const visits = found.length
    ? await db.sale.groupBy({
        by: ["customerId"],
        where: { status: "PAID", customerId: { in: found.map((c) => c.id) } },
        _count: { _all: true },
        _max: { paidAt: true },
      })
    : [];
  const byId = new Map(visits.map((v) => [v.customerId, v]));
  return {
    hits: found.map((c) => {
      const v = byId.get(c.id);
      return { ...c, visits: v?._count._all ?? 0, lastVisit: v?._max.paidAt?.toISOString() ?? null };
    }),
    byName: byName._count._all ? { visits: byName._count._all, lastVisit: byName._max.paidAt?.toISOString() ?? null } : null,
  };
}

/** Daftarkan pelanggan baru langsung dari kasir (nama + nomor HP). */
export async function quickAddCustomer(name: string, phoneInput: string): Promise<Result<CustomerHit>> {
  try {
    await requireSession();
    const clean = name.trim().slice(0, 60);
    const phone = normPhone(phoneInput);
    if (!clean) throw new Error("Isi nama pelanggan");
    if (!phone) throw new Error("Nomor HP belum benar, contoh 081234567890");
    const existing = await db.customer.findUnique({ where: { phone }, select: { id: true, name: true, phone: true, points: true } });
    if (existing) throw new Error(`Nomor ${phone} sudah terdaftar atas nama ${existing.name}. Cari namanya di daftar.`);
    const c = await createCustomer({ name: clean, phone });
    revalidatePath("/pelanggan");
    return { ok: true, data: { id: c.id, name: c.name, phone: c.phone, points: c.points, visits: 0, lastVisit: null } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Terjadi kesalahan" };
  }
}

/** Simpan dari halaman Pelanggan. Semua peran bisa mengubah data; saldo poin hanya bisa diubah Owner. */
export async function saveCustomer(id: string | null, form: FormData) {
  const session = await requireSession();
  const self = id ? `/pelanggan/${id}` : "/pelanggan/baru";
  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const phoneRaw = String(form.get("phone") ?? "").trim();
  const phone = normPhone(phoneRaw);
  if (!name) back(self, "error", "Isi nama pelanggan");
  if (phoneRaw && !phone) back(self, "error", "Nomor HP belum benar, contoh 081234567890");
  const g = String(form.get("gender") ?? "");
  const data = {
    name,
    phone,
    gender: g === "L" || g === "P" ? g : null,
    email: String(form.get("email") ?? "").trim().slice(0, 120) || null,
    address: String(form.get("address") ?? "").trim().slice(0, 200) || null,
  };
  let points: number | undefined;
  if (session.role === "OWNER" && form.has("points")) {
    const n = Number(String(form.get("points")).replace(/\D/g, ""));
    if (!Number.isInteger(n) || n < 0 || n > 10_000_000) back(self, "error", "Poin harus angka 0 atau lebih");
    points = n;
  }
  try {
    if (id) await db.customer.update({ where: { id }, data: { ...data, ...(points !== undefined ? { points } : {}) } });
    else await createCustomer({ ...data, points: points ?? 0 });
  } catch (e) {
    if (phoneTaken(e)) back(self, "error", `Nomor ${phone} sudah dipakai pelanggan lain`);
    throw e;
  }
  revalidatePath("/pelanggan");
  back("/pelanggan", "ok", `Pelanggan "${name}" disimpan`);
}

/**
 * Impor dari file ekspor majoo. Browser hanya membaca tabelnya; isinya diperiksa ulang di sini. Pelanggan
 * dicocokkan dari kodenya: yang sudah ada diperbarui (termasuk saldo poin, mengikuti file), yang belum ada
 * ditambahkan. Nomor HP yang sudah dipakai pelanggan lain dikosongkan agar impor tidak gagal.
 */
export async function importCustomers(table: string[][]): Promise<Result<{ created: number; updated: number; skipped: number; phoneDropped: number }>> {
  try {
    await requireOwner();
    if (!Array.isArray(table) || table.length > 20000) throw new Error("File terlalu besar, maksimal 20.000 baris sekali impor");
    const parsed = parseCustomerRows(table.map((r) => (Array.isArray(r) ? r.slice(0, 40).map((c) => String(c ?? "").slice(0, 300)) : [])));
    if ("error" in parsed) throw new Error(parsed.error);
    const { rows, skipped } = parsed;
    if (!rows.length) throw new Error("Tidak ada data pelanggan di file");
    const existing = await db.customer.findMany({ select: { id: true, code: true, phone: true } });
    const byCode = new Map(existing.map((c) => [c.code, c]));
    const phoneOwner = new Map(existing.filter((c) => c.phone).map((c) => [c.phone!, c.code]));
    let phoneDropped = 0;
    const fixed = rows.map((r) => {
      const owner = r.phone ? phoneOwner.get(r.phone) : undefined;
      if (r.phone && owner && owner !== r.code) {
        phoneDropped++;
        return { ...r, phone: null };
      }
      if (r.phone) phoneOwner.set(r.phone, r.code);
      return r;
    });
    const creates = fixed.filter((r) => !byCode.has(r.code));
    const updates = fixed.filter((r) => byCode.has(r.code));
    const col = <K extends keyof (typeof fixed)[number]>(k: K) => fixed.map((r) => r[k]);
    await db.$transaction([
      // Lepas dulu nomor HP pelanggan yang akan diperbarui, supaya tukar nomor antar pelanggan tidak bentrok.
      db.customer.updateMany({ where: { code: { in: updates.map((r) => r.code) } }, data: { phone: null } }),
      // Satu perintah untuk semua baris (tambah atau perbarui), supaya cepat walau database jauh.
      db.$executeRaw`
        INSERT INTO "Customer" ("id", "code", "name", "phone", "gender", "email", "address", "points", "updatedAt")
        SELECT gen_random_uuid()::text, t.code, t.name, t.phone, t.gender, t.email, t.address, t.points, now()
        FROM unnest(${col("code")}::text[], ${col("name")}::text[], ${col("phone")}::text[], ${col("gender")}::text[],
                    ${col("email")}::text[], ${col("address")}::text[], ${col("points")}::int[])
          AS t(code, name, phone, gender, email, address, points)
        ON CONFLICT ("code") DO UPDATE SET
          "name" = EXCLUDED."name", "phone" = EXCLUDED."phone", "gender" = EXCLUDED."gender", "email" = EXCLUDED."email",
          "address" = EXCLUDED."address", "points" = EXCLUDED."points", "updatedAt" = now()`,
    ]);
    revalidatePath("/pelanggan");
    return { ok: true, data: { created: creates.length, updated: updates.length, skipped, phoneDropped } };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Impor gagal" };
  }
}
