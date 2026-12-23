import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/dates";
import { num, rp } from "@/lib/money";
import { ORDER_TYPES } from "@/lib/racikan";
import { MultiLineChart } from "@/components/multi-line-chart";
import { buildProductReport, GROUPING_LABEL, METRIC_LABEL, type Grouping, type Metric } from "@/lib/product-report";
import { loadProductLines, productReportFilters, productReportQuery, type ProductReportParams } from "@/lib/product-report-query";

export const dynamic = "force-dynamic";

const SORTS = { penjualan: "Penjualan terbesar", jumlah: "Jumlah terbanyak", nama: "Nama A-Z" } as const;
type Sort = keyof typeof SORTS;

export default async function PenjualanProdukPage({ searchParams }: { searchParams: Promise<ProductReportParams & { urut?: string }> }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const f = productReportFilters(sp, session.outletId);
  const sort: Sort = sp.urut === "jumlah" || sp.urut === "nama" ? sp.urut : "penjualan";
  const [outlets, categories, lines, usedTypes] = await Promise.all([
    db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { id: true, name: true } }),
    loadProductLines(f),
    db.sale.findMany({ distinct: ["orderType"], select: { orderType: true } }),
  ]);
  const r = buildProductReport(lines, { grouping: f.grouping, metric: f.metric, from: f.from, to: f.to });
  const rows = [...r.rows].sort((a, b) => (sort === "nama" ? a.name.localeCompare(b.name) : sort === "jumlah" ? b.qty - a.qty || b.sales - a.sales : 0));
  const orderTypes = [...new Set([...ORDER_TYPES, ...usedTypes.map((t) => t.orderType)])];
  const href = (extra: Record<string, string>) => `/laporan/produk?${productReportQuery({ ...f, ...extra } as typeof f, session.outletId, sort !== "penjualan" ? { urut: sort } : {})}`;
  const range = f.from === f.to ? fmtDate(f.from) : `${fmtDate(f.from)} - ${fmtDate(f.to)}`;

  return (
    <div className="page preport">
      <div className="phead">
        <div>
          <h1>Penjualan Produk</h1>
          <p>
            {range}
            {outlets.length > 1 ? ` · ${f.outlet === "semua" ? "Semua outlet" : (outlets.find((o) => o.id === f.outlet)?.name ?? "")}` : ""}
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <Link className="btn ghost" href="/laporan">
            Laporan Ringkasan
          </Link>
          <a className="btn primary" href={`/laporan/produk/csv?${productReportQuery(f, session.outletId)}`} download>
            Ekspor Excel
          </a>
          <a className="btn ghost" href={`/laporan/produk/csv?${productReportQuery(f, session.outletId, { format: "csv" })}`} download>
            CSV
          </a>
        </div>
      </div>

      <form className="filters" method="get">
        <input name="q" defaultValue={f.q} placeholder="Cari nama produk atau SKU…" />
        <label className="inline">
          Dari <input type="date" name="dari" defaultValue={f.from} style={{ flex: "none", minWidth: 0 }} />
        </label>
        <label className="inline">
          Sampai <input type="date" name="sampai" defaultValue={f.to} style={{ flex: "none", minWidth: 0 }} />
        </label>
        <select name="kat" defaultValue={f.category} aria-label="Kategori">
          <option value="">Semua Kategori</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
        <select name="jenis" defaultValue={f.orderType} aria-label="Jenis order">
          <option value="">Semua Jenis Order</option>
          {orderTypes.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        {outlets.length > 1 && (
          <select name="o" defaultValue={f.outlet} aria-label="Outlet">
            <option value="semua">Semua Outlet</option>
            {outlets.map((o) => (
              <option key={o.id} value={o.id}>
                {o.name}
              </option>
            ))}
          </select>
        )}
        {f.grouping !== "hari" && <input type="hidden" name="g" value={f.grouping} />}
        {f.metric !== "penjualan" && <input type="hidden" name="m" value={f.metric} />}
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>

      <div className="panel pad" style={{ marginBottom: 14 }}>
        <div className="pchart-head">
          <h2>Grafik Penjualan Produk</h2>
          <div className="seg">
            {(Object.keys(GROUPING_LABEL) as Grouping[]).map((g) => (
              <Link key={g} href={href({ grouping: g })} className={g === f.grouping ? "on" : ""}>
                {GROUPING_LABEL[g]}
              </Link>
            ))}
          </div>
          <div className="seg">
            {(Object.keys(METRIC_LABEL) as Metric[]).map((m) => (
              <Link key={m} href={href({ metric: m })} className={m === f.metric ? "on" : ""}>
                {METRIC_LABEL[m]}
              </Link>
            ))}
          </div>
        </div>
        {r.chart.series.length ? (
          <MultiLineChart labels={r.chart.labels} series={r.chart.series} money={f.metric === "penjualan"} />
        ) : (
          <p className="empty">Belum ada penjualan produk pada periode ini.</p>
        )}
        <p className="note" style={{ textAlign: "left" }}>
          {r.chart.series.length} produk teratas menurut {METRIC_LABEL[f.metric].toLowerCase()}. Ketuk nama produk untuk menyembunyikan garisnya.
        </p>
      </div>

      <div className="cards pcards">
        <div className="card c1">
          <small>Total Penjualan Per Produk</small>
          <b>{rp(r.totals.sales)}</b>
          <em>Sebelum potongan promo per transaksi</em>
        </div>
        <div className="card c2">
          <small>Total Produk Terjual</small>
          <b>{num(r.totals.qty)} Produk</b>
          <em>{r.rows.filter((x) => x.qty > 0).length} jenis produk</em>
        </div>
        <div className="card c3">
          <small>Total Laba Kotor Per Produk</small>
          <b>{r.totals.profitCoverage > 0 ? rp(r.totals.profit) : "-"}</b>
          <em>
            {r.totals.profitCoverage > 0
              ? r.totals.profitCoverage < 1
                ? `Dari ${Math.round(r.totals.profitCoverage * 100)}% penjualan yang punya harga modal`
                : "Penjualan dikurangi harga modal"
              : "Isi harga modal di Produk untuk melihat laba"}
          </em>
        </div>
        <div className="card c4">
          <small>Total Refund</small>
          <b>{rp(r.totals.refund)}</b>
          <em>{num(r.totals.refundQty)} produk dari transaksi yang dibatalkan</em>
        </div>
      </div>

      <div className="tbar">
        <span>{num(rows.length)} produk</span>
        <div className="seg">
          {(Object.keys(SORTS) as Sort[]).map((s) => (
            <Link
              key={s}
              href={`/laporan/produk?${productReportQuery(f, session.outletId, s !== "penjualan" ? { urut: s } : {})}`}
              className={s === sort ? "on" : ""}
            >
              {SORTS[s]}
            </Link>
          ))}
        </div>
      </div>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Produk</th>
              <th>SKU</th>
              <th>Kategori</th>
              <th className="r">Jumlah</th>
              <th className="r">Penjualan (Rp)</th>
              <th className="r">Jumlah Refund</th>
              <th className="r">Refund (Rp)</th>
              <th className="r">Laba Kotor (Rp)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((p) => (
              <tr key={p.productId}>
                <td>{p.name}</td>
                <td>{p.sku ?? "-"}</td>
                <td>{p.category}</td>
                <td className="r">{num(p.qty)}</td>
                <td className="r">{rp(p.sales)}</td>
                <td className="r">{p.refundQty ? num(p.refundQty) : "-"}</td>
                <td className="r">{p.refund ? rp(p.refund) : "-"}</td>
                <td className="r">{p.profit === null ? "-" : rp(p.profit)}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr>
                <td colSpan={8} className="empty">
                  Tidak ada produk terjual dengan filter ini.
                </td>
              </tr>
            )}
          </tbody>
          {rows.length > 0 && (
            <tfoot>
              <tr>
                <th colSpan={3}>Total</th>
                <th className="r">{num(r.totals.qty)}</th>
                <th className="r">{rp(r.totals.sales)}</th>
                <th className="r">{num(r.totals.refundQty)}</th>
                <th className="r">{rp(r.totals.refund)}</th>
                <th className="r">{r.totals.profitCoverage > 0 ? rp(r.totals.profit) : "-"}</th>
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}
