import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/dates";
import { Flash, type FlashParams } from "@/components/flash";

export default async function AkunPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const users = await db.user.findMany({
    // Kasir outlet ini, dan semua Owner (Owner berlaku di semua outlet).
    where: { OR: [{ outletId: session.outletId }, { role: "OWNER" }] },
    orderBy: [{ active: "desc" }, { code: "asc" }],
    include: { sales: { where: { status: "PAID" }, orderBy: { paidAt: "desc" }, take: 1, select: { paidAt: true } } },
  });
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Akun Kasir</h1>
          <p>Setiap kasir login dengan PIN sendiri, jadi transaksi tercatat atas namanya. Kode kasir dipakai di nomor invoice, contoh SBJGGK11797079238.</p>
        </div>
        <Link className="btn primary" href="/akun/baru">
          + Tambah Kasir
        </Link>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Nama</th>
              <th>Kode</th>
              <th>Peran</th>
              <th>Transaksi terakhir</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <Link href={`/akun/${u.id}`}>{u.name}</Link>
                  {u.id === session.userId && <small style={{ color: "var(--mute)" }}> (Anda)</small>}
                </td>
                <td>{u.code}</td>
                <td>{u.role === "OWNER" ? "Owner" : "Kasir"}</td>
                <td>{u.sales[0]?.paidAt ? fmtDateTime(u.sales[0].paidAt) : "-"}</td>
                <td>{u.active ? <span className="tag">Aktif</span> : <span className="tag off">Nonaktif</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
