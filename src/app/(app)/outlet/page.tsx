import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";
import { createOutlet, disableOutletLogin, saveOutletInfo, saveOutletLogin, signOutAllDevices, switchOutlet } from "./actions";

export const dynamic = "force-dynamic";

export default async function OutletPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [outlet, users, outlets] = await Promise.all([
    db.outlet.findUniqueOrThrow({ where: { id: session.outletId } }),
    db.user.count({ where: { outletId: session.outletId, active: true } }),
    db.outlet.findMany({
      orderBy: { createdAt: "asc" },
      select: { id: true, name: true, code: true, loginPasswordHash: true, _count: { select: { users: { where: { active: true, role: "KASIR" } } } } },
    }),
  ]);
  const on = !!outlet.loginPasswordHash;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Outlet</h1>
          <p>Sedang membuka: {outlet.name}. Transaksi, kasir, shift, stok, dan laporan terpisah per outlet; produk, harga, dan pelanggan dipakai bersama.</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />

      <h2 className="ptitle">Semua outlet</h2>
      <div className="panel tscroll" style={{ maxWidth: 820 }}>
        <table className="list">
          <thead>
            <tr>
              <th>Outlet</th>
              <th>Kode</th>
              <th>Kasir</th>
              <th>Login outlet</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {outlets.map((o) => (
              <tr key={o.id}>
                <td>
                  <b>{o.name}</b>
                </td>
                <td>{o.code}</td>
                <td>{o._count.users}</td>
                <td>{o.loginPasswordHash ? <span className="tag">Aktif</span> : <span className="tag off">Belum</span>}</td>
                <td className="r">
                  {o.id === outlet.id ? (
                    <span className="tag">Sedang dibuka</span>
                  ) : (
                    <form action={switchOutlet.bind(null, o.id)}>
                      <button className="btn ghost" type="submit" style={{ padding: "6px 14px" }}>
                        Buka
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <details className="add-outlet">
        <summary>+ Tambah Outlet</summary>
        <form className="form" action={createOutlet} autoComplete="off">
          <label>
            Nama outlet
            <input name="name" required maxLength={60} placeholder="Contoh: Jagoan Kediri Kota" />
          </label>
          <label>
            Kode outlet (2 huruf/angka)
            <input name="code" required pattern="[A-Za-z0-9]{2}" maxLength={2} style={{ textTransform: "uppercase" }} placeholder="KD" />
          </label>
          <label className="full">
            Alamat
            <input name="address" maxLength={200} />
          </label>
          <div className="note full" style={{ textAlign: "left" }}>
            Kode dipakai di nomor invoice dan harus beda tiap outlet. Pengaturan struk, poin, dan kunci layar disalin dari outlet ini. Setelah dibuat, tekan Buka lalu buat akun kasir dan Buka Kasir di outlet baru.
          </div>
          <div className="actions">
            <button className="btn primary" type="submit">
              Tambah Outlet
            </button>
          </div>
        </form>
      </details>

      <h2 className="ptitle" style={{ marginTop: 22 }}>Data outlet {outlet.name}</h2>

      <form className="form" action={saveOutletInfo}>
        <label>
          Nama outlet
          <input name="name" defaultValue={outlet.name} required maxLength={60} />
        </label>
        <label>
          Nama usaha
          <input name="brand" defaultValue={outlet.brand} required maxLength={60} />
        </label>
        <label>
          Tagline
          <input name="tagline" defaultValue={outlet.tagline ?? ""} maxLength={80} placeholder="Contoh: Jagonya Seblak Prasmanan" />
        </label>
        <label>
          Alamat
          <input name="address" defaultValue={outlet.address ?? ""} maxLength={200} />
        </label>
        <div className="note full" style={{ textAlign: "left" }}>
          Nama outlet tampil di layar login, kepala aplikasi, dan kepala struk (bila kepala struk di Pengaturan dikosongkan).
        </div>
        <div className="actions">
          <button className="btn primary" type="submit">
            Simpan
          </button>
        </div>
      </form>

      <h2 className="ptitle" style={{ marginTop: 22 }}>
        Login outlet {on ? <span className="tag">Aktif</span> : <span className="tag off">Belum aktif</span>}
      </h2>
      <form className="form" action={saveOutletLogin} autoComplete="off">
        <div className="note full" style={{ textAlign: "left" }}>
          Bila aktif, tablet baru harus masuk dengan username dan password outlet sekali dulu, baru kasir masuk dengan PIN. Orang yang hanya tahu alamat web dan menebak PIN tidak bisa masuk.
        </div>
        <label>
          Username outlet
          <input name="username" defaultValue={outlet.loginUsername ?? ""} required maxLength={40} autoCapitalize="none" placeholder="Contoh: gogorante" />
        </label>
        <span />
        <label>
          {on ? "Password baru (kosongkan bila tidak diganti)" : "Password (minimal 8 karakter)"}
          <input name="password" type="password" minLength={8} required={!on} autoComplete="new-password" />
        </label>
        <label>
          Ulangi password
          <input name="confirm" type="password" minLength={8} required={!on} autoComplete="new-password" />
        </label>
        <div className="actions">
          <button className="btn primary" type="submit">
            {on ? "Simpan login outlet" : "Aktifkan login outlet"}
          </button>
        </div>
      </form>
      {on && (
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 12 }}>
          <form action={signOutAllDevices}>
            <button className="btn ghost" type="submit">
              Keluarkan semua tablet lain
            </button>
          </form>
          <form action={disableOutletLogin}>
            <button className="btn ghost" type="submit">
              Matikan login outlet
            </button>
          </form>
        </div>
      )}

      <h2 className="ptitle" style={{ marginTop: 22 }}>Login kasir</h2>
      <p style={{ marginTop: 0 }}>
        {users} akun aktif. Nama, kode, PIN, dan peran tiap kasir diatur di <Link href="/akun">Akun Kasir</Link>.
      </p>
    </div>
  );
}
