import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/dates";
import { num, rp } from "@/lib/money";
import { Flash, type FlashParams } from "@/components/flash";
import { saveCustomer } from "../actions";

export default async function PelangganEditPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const session = await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  const c =
    id === "baru"
      ? null
      : await db.customer.findUnique({
          where: { id },
          include: { sales: { where: { status: "PAID" }, orderBy: { paidAt: "desc" }, take: 10, select: { id: true, number: true, paidAt: true, total: true, pointsEarned: true } } },
        });
  if (id !== "baru" && !c) notFound();
  const owner = session.role === "OWNER";
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{c ? c.name : "Tambah Pelanggan"}</h1>
          {c && (
            <p>
              Kode {c.code} · {num(c.points)} poin
            </p>
          )}
        </div>
      </div>
      <Flash error={sp.error} />
      <form className="form" action={saveCustomer.bind(null, c?.id ?? null)} autoComplete="off">
        <label>
          Nama
          <input name="name" defaultValue={c?.name} required maxLength={60} />
        </label>
        <label>
          No HP
          <input name="phone" defaultValue={c?.phone ?? ""} inputMode="tel" placeholder="08..." maxLength={20} />
        </label>
        <label>
          Jenis kelamin
          <select name="gender" defaultValue={c?.gender ?? ""}>
            <option value="">-</option>
            <option value="P">Perempuan</option>
            <option value="L">Laki-laki</option>
          </select>
        </label>
        <label>
          Email
          <input name="email" type="email" defaultValue={c?.email ?? ""} maxLength={120} />
        </label>
        <label className="full">
          Alamat
          <input name="address" defaultValue={c?.address ?? ""} maxLength={200} />
        </label>
        {owner && (
          <label>
            Saldo poin
            <input name="points" inputMode="numeric" pattern="\d*" defaultValue={c?.points ?? 0} />
            <small>Hanya Owner yang bisa mengubah poin.</small>
          </label>
        )}
        <div className="actions">
          <Link className="btn ghost" href="/pelanggan">
            Batal
          </Link>
          <button className="btn primary" type="submit">
            Simpan
          </button>
        </div>
      </form>
      {c && c.sales.length > 0 && (
        <>
          <h2 style={{ margin: "22px 0 8px", fontSize: 18 }}>Transaksi terakhir</h2>
          <div className="panel tscroll" style={{ maxWidth: 820 }}>
            <table className="list">
              <thead>
                <tr>
                  <th>Nomor</th>
                  <th>Waktu</th>
                  <th className="r">Total</th>
                  <th className="r">Poin</th>
                </tr>
              </thead>
              <tbody>
                {c.sales.map((s) => (
                  <tr key={s.id}>
                    <td><Link href={`/penjualan/${s.id}`}>{s.number}</Link></td>
                    <td>{s.paidAt ? fmtDateTime(s.paidAt) : "-"}</td>
                    <td className="r">{rp(s.total)}</td>
                    <td className="r">{s.pointsEarned ? `+${s.pointsEarned}` : "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
