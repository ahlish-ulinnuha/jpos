import Link from "next/link";
import { Prisma } from "@prisma/client";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { Flash, type FlashParams } from "@/components/flash";

const PAGE = 100;

export default async function PelangganPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireSession();
  const sp = await searchParams;
  const q = sp.q?.trim() ?? "";
  const urut = sp.urut === "nama" ? "nama" : "poin";
  const digits = q.replace(/\D/g, "");
  const where: Prisma.CustomerWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { code: { contains: q, mode: "insensitive" } },
          ...(digits.length >= 3 ? [{ phone: { contains: digits.replace(/^62/, "0") } }] : []),
        ],
      }
    : {};
  const [total, customers, sum] = await Promise.all([
    db.customer.count({ where }),
    db.customer.findMany({
      where,
      orderBy: urut === "nama" ? [{ name: "asc" }] : [{ points: "desc" }, { name: "asc" }],
      take: PAGE,
      select: { id: true, code: true, name: true, phone: true, points: true },
    }),
    db.customer.aggregate({ _sum: { points: true }, _count: true }),
  ]);
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Pelanggan</h1>
          <p>
            {num(sum._count)} pelanggan · {num(sum._sum.points ?? 0)} poin tersimpan
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          {session.role === "OWNER" && (
            <>
              <Link className="btn ghost" href="/pelanggan/poin">
                Update Poin majoo
              </Link>
              <Link className="btn ghost" href="/pelanggan/impor">
                Impor dari majoo
              </Link>
            </>
          )}
          <Link className="btn primary" href="/pelanggan/baru">
            + Tambah Pelanggan
          </Link>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <form className="filters" method="get">
        <input name="q" defaultValue={q} placeholder="Cari nama, nomor HP, atau kode" aria-label="Cari pelanggan" />
        <select name="urut" defaultValue={urut} aria-label="Urutkan">
          <option value="poin">Poin terbanyak</option>
          <option value="nama">Nama A-Z</option>
        </select>
        <button className="btn ghost" type="submit">
          Cari
        </button>
      </form>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Nama</th>
              <th>No HP</th>
              <th>Kode</th>
              <th className="r">Poin</th>
            </tr>
          </thead>
          <tbody>
            {customers.map((c) => (
              <tr key={c.id}>
                <td>
                  <Link href={`/pelanggan/${c.id}`}>{c.name}</Link>
                </td>
                <td>{c.phone ?? "-"}</td>
                <td>{c.code}</td>
                <td className="r">{num(c.points)}</td>
              </tr>
            ))}
            {!customers.length && (
              <tr>
                <td colSpan={4} className="empty">
                  {q ? "Tidak ada pelanggan yang cocok" : "Belum ada pelanggan. Owner bisa impor dari file ekspor majoo."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {total > PAGE && (
        <p className="note">
          Menampilkan {PAGE} dari {num(total)} pelanggan. Pakai pencarian untuk menemukan yang lain.
        </p>
      )}
    </div>
  );
}
