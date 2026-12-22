import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { fmtDate } from "@/lib/dates";
import { rp } from "@/lib/money";
import { buildReport } from "@/lib/report";
import { loadReportSales, reportPeriod } from "@/lib/report-query";

export const dynamic = "force-dynamic";

export default async function LaporanPage({ searchParams }: { searchParams: Promise<{ dari?: string; sampai?: string }> }) {
  const session = await requireOwner();
  const { from, to } = reportPeriod(await searchParams);
  const r = buildReport(await loadReportSales(session.outletId, from, to));
  const maxHour = Math.max(1, ...r.byHour);
  const hours = r.byHour.map((n, h) => ({ n, h })).filter(({ n, h }) => n > 0 || (h >= 8 && h <= 22));
  const csv = `/laporan/csv?dari=${from}&sampai=${to}`;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Laporan</h1>
          <p>{from === to ? fmtDate(from) : `${fmtDate(from)} s/d ${fmtDate(to)}`}</p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn ghost" href={`/laporan/produk?dari=${from}&sampai=${to}`}>
            Penjualan Produk
          </Link>
          <a className="btn primary" href={csv} download>
            Ekspor Excel
          </a>
          <a className="btn ghost" href={`${csv}&format=csv`} download>
            CSV
          </a>
        </div>
      </div>
      <form className="filters" method="get">
        <label className="inline">
          Dari <input type="date" name="dari" defaultValue={from} style={{ flex: "none", minWidth: 0 }} />
        </label>
        <label className="inline">
          Sampai <input type="date" name="sampai" defaultValue={to} style={{ flex: "none", minWidth: 0 }} />
        </label>
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>

      <div className="cards">
        <div className="card">
          <small>Penjualan</small>
          <b>{rp(r.revenue)}</b>
        </div>
        <div className="card">
          <small>Transaksi</small>
          <b>{r.count}</b>
          <em>Rata-rata {rp(r.average)}</em>
        </div>
        <div className="card">
          <small>Item terjual</small>
          <b>{r.itemsSold}</b>
        </div>
        <div className="card">
          <small>Laba kotor</small>
          <b>{r.costCoverage > 0 ? rp(r.grossProfit) : "-"}</b>
          <em>
            {r.costCoverage > 0
              ? `Dari ${Math.round(r.costCoverage * 100)}% penjualan yang punya harga modal`
              : "Isi harga modal di Produk untuk melihat laba"}
          </em>
        </div>
      </div>

      <div className="grid2">
        <div className="panel pad">
          <h2>Metode pembayaran</h2>
          <table className="list">
            <tbody>
              {Object.entries(r.byMethod)
                .sort((a, b) => b[1] - a[1])
                .map(([m, v]) => (
                  <tr key={m}>
                    <td>{m}</td>
                    <td className="r">{rp(v)}</td>
                  </tr>
                ))}
              {Object.keys(r.byMethod).length === 0 && (
                <tr>
                  <td className="empty">Belum ada data</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="panel pad">
          <h2>Jenis order</h2>
          <table className="list">
            <tbody>
              {Object.entries(r.byType)
                .sort((a, b) => b[1].total - a[1].total)
                .map(([t, v]) => (
                  <tr key={t}>
                    <td>{t}</td>
                    <td className="r">{v.count} trx</td>
                    <td className="r">{rp(v.total)}</td>
                  </tr>
                ))}
              {Object.keys(r.byType).length === 0 && (
                <tr>
                  <td className="empty">Belum ada data</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="panel pad" style={{ marginBottom: 14 }}>
        <h2>Transaksi per jam</h2>
        <div className="hours" aria-label="Jumlah transaksi per jam">
          {hours.map(({ n, h }) => (
            <div key={h} title={`${String(h).padStart(2, "0")}:00 · ${n} transaksi`}>
              {n > 0 && <span>{n}</span>}
              <i style={{ height: `${(n / maxHour) * 85}%` }} />
              <span>{String(h).padStart(2, "0")}</span>
            </div>
          ))}
        </div>
      </div>

      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>#</th>
              <th>Produk terlaris</th>
              <th className="r">Qty</th>
              <th className="r">Penjualan</th>
            </tr>
          </thead>
          <tbody>
            {r.topProducts.slice(0, 30).map((p, i) => (
              <tr key={p.name + i}>
                <td>{i + 1}</td>
                <td>{p.name}</td>
                <td className="r">{p.qty}</td>
                <td className="r">{rp(p.total)}</td>
              </tr>
            ))}
            {r.topProducts.length === 0 && (
              <tr>
                <td colSpan={4} className="empty">
                  Belum ada penjualan pada periode ini. <Link href="/penjualan">Lihat Penjualan</Link>
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
