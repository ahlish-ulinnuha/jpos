import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";
import { MIN_PASSWORD } from "@/lib/user-form";
import { canLoginAt } from "@/lib/pin";
import { MultiOutlet } from "./multi-outlet";
import { saveUser } from "../actions";
import { ResetPin } from "./reset-pin";

export default async function AkunEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const session = await requireOwner();
  const { id } = await params;
  const sp = await searchParams;
  const u = id === "baru" ? null : await db.user.findFirst({ where: { id, ...canLoginAt([session.outletId]) }, include: { extraOutlets: { select: { outletId: true } } } });
  const outlets = await db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  const home = u?.outletId ?? session.outletId;
  const extra = new Set(u?.extraOutlets.map((e) => e.outletId) ?? []);
  if (id !== "baru" && !u) notFound();
  // Usulan kode untuk kasir baru: K1, K2, ... yang belum dipakai.
  const used = new Set(u ? [] : (await db.user.findMany({ where: { outletId: session.outletId }, select: { code: true } })).map((x) => x.code));
  const nextCode = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((c) => `K${c}`).find((c) => !used.has(c)) ?? "";
  return (
    <div className="page">
      <div className="phead">
        <h1>{u ? `Ubah Akun ${u.name}` : "Tambah Kasir"}</h1>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      {u && <ResetPin id={u.id} name={u.name} />}
      <form className="form" action={saveUser.bind(null, u?.id ?? null)} autoComplete="off">
        <label>
          Nama
          <input name="name" defaultValue={u?.name} placeholder="Contoh: Kasir 2 / Rina" required maxLength={40} />
        </label>
        <label>
          Kode kasir (2 huruf/angka)
          <input name="code" defaultValue={u?.code ?? nextCode} pattern="[A-Za-z0-9]{2}" maxLength={2} required style={{ textTransform: "uppercase" }} />
        </label>
        <label>
          {u ? "PIN baru (kosongkan bila tidak diganti)" : "PIN (6 angka)"}
          <input name="pin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} required={!u} autoComplete="new-password" />
        </label>
        <label>
          Peran
          <select name="role" defaultValue={u?.role ?? "KASIR"}>
            <option value="KASIR">Kasir</option>
            <option value="OWNER">Admin (semua outlet, bisa buka Laporan, Produk, Pengaturan)</option>
          </select>
        </label>
        {outlets.length > 1 && (
          <MultiOutlet
            home={outlets.find((o) => o.id === home)?.name ?? ""}
            others={outlets.filter((o) => o.id !== home).map((o) => ({ ...o, checked: extra.has(o.id) }))}
            isNew={!u}
          />
        )}
        <fieldset className="full owner-only">
          <legend className="ptitle">Login Admin dengan email (opsional)</legend>
          <label>
            Email
            <input name="email" type="email" defaultValue={u?.email ?? ""} placeholder="nama@email.com" maxLength={120} autoComplete="off" />
          </label>
          <label>
            {u?.passwordHash ? "Kata sandi baru (kosongkan bila tidak diganti)" : `Kata sandi (minimal ${MIN_PASSWORD} karakter)`}
            <input name="password" type="password" minLength={MIN_PASSWORD} maxLength={72} autoComplete="new-password" />
          </label>
          <div className="note full" style={{ textAlign: "left" }}>
            Hanya untuk peran Admin. Admin bisa masuk di halaman <b>/auth/login</b> dari HP atau laptop, tanpa login outlet. Kosongkan email untuk mematikan login email.
          </div>
        </fieldset>
        {u && (
          <label className="check full">
            <input type="checkbox" name="active" defaultChecked={u.active} /> Aktif (bisa login)
          </label>
        )}
        <div className="note full" style={{ textAlign: "left" }}>
          PIN tidak boleh sama dengan akun lain dan jangan yang mudah ditebak seperti 000000 atau 123456. Akun yang dinonaktifkan langsung keluar dari semua tablet.
        </div>
        <div className="actions">
          <Link className="btn ghost" href="/akun">
            Batal
          </Link>
          <button className="btn primary" type="submit">
            Simpan
          </button>
        </div>
      </form>
    </div>
  );
}
