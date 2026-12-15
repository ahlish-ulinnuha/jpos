import { ACTIVE_WINDOW_MS, requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtAgo, fmtDateTime, fmtDuration } from "@/lib/dates";
import { rp } from "@/lib/money";
import Link from "next/link";
import { byCashier, shiftCash } from "@/lib/report";
import { Flash, type FlashParams } from "@/components/flash";
import { closeShift, openShift } from "./actions";

export default async function ShiftPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireSession();
  const sp = await searchParams;
  const shifts = await db.shift.findMany({
    where: { outletId: session.outletId },
    orderBy: { openedAt: "desc" },
    take: 10,
    include: { user: { select: { name: true } }, sales: { where: { status: "PAID" }, select: { total: true, payments: { select: { method: true, amount: true } }, user: { select: { name: true } } } } },
  });
  const now = Date.now();
  // Akun yang memakai aplikasi di outlet ini dalam 15 menit terakhir (Owner ikut terlihat bila sedang di sini).
  const activeUsers = await db.user.findMany({
    where: { active: true, lastSeenOutletId: session.outletId, lastSeenAt: { gte: new Date(now - ACTIVE_WINDOW_MS) } },
    orderBy: { lastSeenAt: "desc" },
    select: { id: true, name: true, role: true, lastSeenAt: true },
  });
  const open = shifts.find((s) => !s.closedAt);
  const last = open ?? shifts[0];
  const cur = open ? shiftCash(open.openingCash, open.sales) : null;
  const perCashier = open ? byCashier(open.sales) : [];
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{open ? "Tutup Kasir" : "Buka Kasir"}</h1>
          <p>{open ? `Dibuka ${fmtDateTime(open.openedAt)} oleh ${open.user.name}` : "Isi modal awal uang di laci sebelum mulai berjualan."}</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="shiftinfo">
        <div className="panel">
          <small>{open ? "Kasir sudah buka" : "Buka kasir terakhir"}</small>
          {last ? (
            <>
              <b>{fmtDuration((last.closedAt?.getTime() ?? now) - last.openedAt.getTime())}</b>
              <span>
                {fmtDateTime(last.openedAt)}
                {last.closedAt ? ` s/d ${fmtDateTime(last.closedAt)}` : " s/d sekarang"} · {last.user.name}
              </span>
            </>
          ) : (
            <b>Belum pernah</b>
          )}
        </div>
        <div className="panel">
          <small>Kasir aktif (15 menit terakhir)</small>
          {activeUsers.length ? (
            <ul>
              {activeUsers.map((u) => (
                <li key={u.id}>
                  <b>{u.name}</b>
                  {u.role === "OWNER" && <span className="tag off">Owner</span>}
                  <span>{fmtAgo(now - u.lastSeenAt!.getTime())}</span>
                </li>
              ))}
            </ul>
          ) : (
            <b>Tidak ada</b>
          )}
        </div>
      </div>
      {!open && (
        <form className="form" action={openShift}>
          <label>
            Modal awal di laci (Rp)
            <input name="openingCash" inputMode="numeric" placeholder="Contoh: 200.000" required autoFocus />
          </label>
          <div className="actions">
            <button className="btn primary" type="submit">
              Buka Kasir
            </button>
          </div>
        </form>
      )}
      {open && cur && (
        <form className="form" action={closeShift}>
          <div className="full sum" style={{ padding: 0, textAlign: "left" }}>
            <div>
              <small>Modal awal</small>
              <b>{rp(open.openingCash)}</b>
            </div>
            <div>
              <small>Penjualan tunai ({open.sales.length} transaksi)</small>
              <b>{rp(cur.cashSales)}</b>
            </div>
            <div>
              <small>Seharusnya di laci</small>
              <b style={{ color: "var(--red)" }}>{rp(cur.expected)}</b>
            </div>
          </div>
          {perCashier.length > 0 && (
            <div className="full panel tscroll">
              <table className="list">
                <thead>
                  <tr>
                    <th>Kasir</th>
                    <th className="r">Transaksi</th>
                    <th className="r">Total penjualan</th>
                    <th className="r">Tunai masuk laci</th>
                  </tr>
                </thead>
                <tbody>
                  {perCashier.map((c) => (
                    <tr key={c.name}>
                      <td>{c.name}</td>
                      <td className="r">{c.count}</td>
                      <td className="r">{rp(c.total)}</td>
                      <td className="r">{rp(c.cash)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <label>
            Uang hasil hitung di laci (Rp)
            <input name="countedCash" inputMode="numeric" required />
          </label>
          <label>
            Catatan
            <input name="note" placeholder="Opsional" />
          </label>
          <label className="check full">
            <input type="checkbox" name="ignoreHeld" /> Tetap tutup walau masih ada order di Daftar Order
          </label>
          <div className="actions">
            <Link className="btn ghost" href={`/shift/${open.id}`}>
              Laporan sementara
            </Link>
            <button className="btn primary" type="submit">
              Tutup Kasir
            </button>
          </div>
        </form>
      )}
      <h2 style={{ font: "700 20px var(--head)", margin: "24px 0 10px" }}>Riwayat kasir</h2>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Dibuka</th>
              <th>Ditutup</th>
              <th>Oleh</th>
              <th>Lama buka</th>
              <th className="r">Modal</th>
              <th className="r">Seharusnya</th>
              <th className="r">Dihitung</th>
              <th className="r">Selisih</th>
            </tr>
          </thead>
          <tbody>
            {shifts.map((s) => {
              const c = shiftCash(s.openingCash, s.sales, s.countedCash);
              return (
                <tr key={s.id}>
                  <td>
                    <Link href={`/shift/${s.id}`}>{fmtDateTime(s.openedAt)}</Link>
                  </td>
                  <td>{s.closedAt ? fmtDateTime(s.closedAt) : <span className="tag">Sedang buka</span>}</td>
                  <td>{s.user.name}</td>
                  <td>{fmtDuration((s.closedAt?.getTime() ?? now) - s.openedAt.getTime())}</td>
                  <td className="r">{rp(s.openingCash)}</td>
                  <td className="r">{rp(c.expected)}</td>
                  <td className="r">{s.countedCash == null ? "-" : rp(s.countedCash)}</td>
                  <td className="r">
                    {c.difference == null ? "-" : <span className={c.difference === 0 ? "tag" : "tag warn"}>{rp(c.difference)}</span>}
                  </td>
                </tr>
              );
            })}
            {shifts.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  Belum ada riwayat
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
