import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import {
  bucketOf,
  change,
  dashboardPeriod,
  monthProjection,
  monthStart,
  PERIOD_LABEL,
  summarize,
  type Bar,
  type PeriodKind,
} from "@/lib/dashboard";
import { fmtLong, isDateString, jakartaRange, todayJakarta } from "@/lib/dates";
import { db } from "@/lib/db";
import { num, rp } from "@/lib/money";
import { stockMap } from "@/lib/stock";
import { LineChart } from "@/components/line-chart";

export const dynamic = "force-dynamic";

type SP = { p?: string; t?: string; o?: string };

const short = (day: string) =>
  new Date(`${day}T00:00:00+07:00`).toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta", day: "numeric", month: "short", year: "2-digit" }).replace(/\./g, "");

function Delta({ now, before, money = false }: { now: number; before: number; money?: boolean }) {
  const c = change(now, before);
  if (c === null) return null;
  const up = c >= 0;
  return (
    <span className={`delta ${up ? "up" : "down"}`} title={`Periode sebelumnya: ${money ? rp(Math.round(before)) : num(Math.round(before * 100) / 100)}`}>
      {up ? "↗" : "↘"} {Math.abs(c).toLocaleString("id-ID", { maximumFractionDigits: 2 })}%
    </span>
  );
}

function Bars({ rows, money = true, empty = "Belum ada transaksi" }: { rows: Bar[]; money?: boolean; empty?: string }) {
  if (!rows.length) return <div className="dempty">{empty}</div>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <div className="dbars">
      {rows.map((r) => (
        <div key={r.label} className="dbar">
          <span className="lb" title={r.label}>
            {r.label}
          </span>
          <span className="tr">
            <small>
              {money ? rp(r.value) : num(r.value)}
              {r.sub && <span> · {r.sub}</span>}
            </small>
            <i style={{ width: `${Math.max(2, (r.value / max) * 100)}%` }} />
          </span>
        </div>
      ))}
    </div>
  );
}

function Box({ title, href, children }: { title: string; href?: string; children: React.ReactNode }) {
  return (
    <div className="panel dbox">
      <h2>{title}</h2>
      {children}
      {href && (
        <Link className="more" href={href}>
          Lihat Semua ›
        </Link>
      )}
    </div>
  );
}

export default async function DashboardPage({ searchParams }: { searchParams: Promise<SP> }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const today = todayJakarta();
  const kind: PeriodKind = sp.p === "minggu" || sp.p === "bulan" ? sp.p : "hari";
  const period = dashboardPeriod(kind, isDateString(sp.t) ? sp.t : today);
  const outlets = await db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, createdAt: true } });
  const pick = outlets.find((o) => o.id === sp.o);
  const outletIds = pick ? [pick.id] : outlets.map((o) => o.id);
  const multi = outlets.length > 1;

  // Akumulasi sejak awal bulan sampai akhir periode (atau hari ini bila periode masih berjalan).
  const accTo = period.to < today ? period.to : today;
  const accFrom = monthStart(accTo);
  const [sales, prev, prevItems, unpaid, acc] = await Promise.all([
    db.sale.findMany({
      where: { outletId: { in: outletIds }, status: "PAID", paidAt: jakartaRange(period.from, period.to) },
      select: {
        total: true,
        orderType: true,
        paidAt: true,
        user: { select: { name: true } },
        outlet: { select: { name: true } },
        payments: { select: { method: true, amount: true } },
        items: { select: { productId: true, name: true, qty: true, price: true, product: { select: { category: { select: { name: true } } } } } },
      },
    }),
    db.sale.findMany({ where: { outletId: { in: outletIds }, status: "PAID", paidAt: jakartaRange(period.prevFrom, period.prevTo) }, select: { total: true, paidAt: true } }),
    db.saleItem.aggregate({ where: { sale: { outletId: { in: outletIds }, status: "PAID", paidAt: jakartaRange(period.prevFrom, period.prevTo) } }, _sum: { qty: true } }),
    db.sale.aggregate({ where: { outletId: { in: outletIds }, status: "HELD", createdAt: jakartaRange(period.from, period.to) }, _sum: { total: true }, _count: { _all: true } }),
    accFrom <= accTo
      ? db.sale.aggregate({ where: { outletId: { in: outletIds }, status: "PAID", paidAt: jakartaRange(accFrom, accTo) }, _sum: { total: true } })
      : null,
  ]);

  const r = summarize(
    sales.map((s) => ({
      total: s.total,
      orderType: s.orderType,
      paidAt: s.paidAt!,
      cashier: s.user.name,
      outlet: s.outlet.name,
      payments: s.payments,
      items: s.items.map((i) => ({ productId: i.productId, name: i.name, qty: i.qty, price: i.price, category: i.product.category.name })),
    })),
    period,
  );
  const prevSeries = period.labels.map(() => 0);
  let prevRevenue = 0;
  for (const s of prev) {
    prevRevenue += s.total;
    const b = bucketOf(kind, period.prevFrom, s.paidAt!);
    if (b >= 0 && b < prevSeries.length) prevSeries[b] += s.total;
  }
  const prevCount = prev.length;
  const prevItemsSold = prevItems._sum.qty ?? 0;
  const unpaidTotal = unpaid._sum.total ?? 0;
  const accumulated = acc?._sum.total ?? 0;
  const projection = accTo.slice(0, 7) === today.slice(0, 7) ? monthProjection(accumulated, accTo) : null;

  // Stok terendah: produk yang stoknya dihitung, di outlet terpilih (atau semua outlet).
  const tracked = await db.product.findMany({ where: { trackStock: true }, select: { id: true, name: true, stock: true, minStock: true } });
  const low: Bar[] = [];
  for (const o of outlets.filter((x) => outletIds.includes(x.id))) {
    const stock = await stockMap(db, o.id, tracked);
    for (const p of tracked) low.push({ label: p.name, value: stock.get(p.id) ?? 0, ...(multi && !pick ? { sub: o.name } : {}) });
  }
  low.sort((a, b) => a.value - b.value);

  const q = (patch: Partial<Record<"p" | "t" | "o", string>>) => {
    const u = new URLSearchParams();
    const v = { p: kind, t: period.from, o: pick?.id ?? "", ...patch };
    if (v.p !== "hari") u.set("p", v.p);
    if (v.t !== today) u.set("t", v.t);
    if (v.o) u.set("o", v.o);
    const s = u.toString();
    return s ? `/dashboard?${s}` : "/dashboard";
  };
  const laporan = `/laporan?dari=${period.from}&sampai=${period.to}`;
  const range = period.from === period.to ? short(period.from) : `${short(period.from)} - ${short(period.to)}`;
  const every = kind === "hari" ? 2 : kind === "bulan" ? 3 : 1;
  // Titik yang sudah lewat: periode lampau penuh, periode berjalan sampai jam/hari ini.
  const upTo = period.to < today ? period.labels.length : period.from > today ? 0 : bucketOf(kind, period.from, new Date()) + 1;

  return (
    <div className="page dash">
      <div className="panel dhead">
        <div className="phead">
          <div>
            <h1>Dashboard Penjualan</h1>
            <p>Diperbarui {fmtLong(new Date())}</p>
          </div>
          {multi && (
            <form method="get" className="doutlet">
              {kind !== "hari" && <input type="hidden" name="p" value={kind} />}
              {period.from !== today && <input type="hidden" name="t" value={period.from} />}
              <select name="o" defaultValue={pick?.id ?? ""} aria-label="Outlet">
                <option value="">Semua Outlet</option>
                {outlets.map((o) => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </select>
              <button className="btn ghost">Terapkan</button>
            </form>
          )}
        </div>
        <div className="dnav">
          <div className="seg">
            {(Object.keys(PERIOD_LABEL) as PeriodKind[]).map((k) => (
              <Link key={k} href={q({ p: k, t: today })} className={k === kind ? "on" : ""}>
                {PERIOD_LABEL[k]}
              </Link>
            ))}
          </div>
          <div className="step">
            <Link href={q({ t: period.prevAnchor })} aria-label="Periode sebelumnya">
              ‹
            </Link>
            <span>{range}</span>
            {period.to < today ? (
              <Link href={q({ t: period.nextAnchor })} aria-label="Periode berikutnya">
                ›
              </Link>
            ) : (
              <span className="off" aria-hidden="true">
                ›
              </span>
            )}
          </div>
        </div>

        <div className="dkpi">
          <div className="k1">
            <small>
              Total Penjualan <Delta now={r.revenue + unpaidTotal} before={prevRevenue} money />
            </small>
            <b>{rp(r.revenue + unpaidTotal)}</b>
            <em>
              Akumulasi dari awal bulan {rp(accumulated)}
              {projection !== null && (
                <>
                  <br />
                  Proyeksi bulan ini {rp(projection)}
                </>
              )}
            </em>
          </div>
          <div className="k2">
            <div>
              <small>Penjualan Belum Dibayar</small>
              <b>{rp(unpaidTotal)}</b>
              {unpaid._count._all > 0 && <em>{unpaid._count._all} order disimpan</em>}
            </div>
            <div>
              <small>
                Penjualan Terbayar <Delta now={r.revenue} before={prevRevenue} money />
              </small>
              <b>{rp(r.revenue)}</b>
            </div>
          </div>
          <div className="k3">
            <div>
              <small>
                Transaksi <Delta now={r.count} before={prevCount} />
              </small>
              <b>{num(r.count)}</b>
            </div>
            <div>
              <small>
                Penjualan per Transaksi <Delta now={r.perSale} before={prevCount ? prevRevenue / prevCount : 0} money />
              </small>
              <b>{rp(Math.round(r.perSale))}</b>
            </div>
            <div>
              <small>
                Produk Terjual <Delta now={r.itemsSold} before={prevItemsSold} />
              </small>
              <b>{num(r.itemsSold)}</b>
            </div>
            <div>
              <small>
                Produk per Transaksi <Delta now={r.itemsPerSale} before={prevCount ? prevItemsSold / prevCount : 0} />
              </small>
              <b>{r.itemsPerSale.toLocaleString("id-ID", { maximumFractionDigits: 1 })}</b>
            </div>
          </div>
        </div>

        <div className="dchart">
          <div className="dct">
            <h2>
              Penjualan <small>{range}</small>
            </h2>
            <div className="legend">
              <span className="prev">Periode Sebelumnya</span>
              <span className="cur">Total Penjualan</span>
            </div>
          </div>
          <LineChart labels={period.labels} current={r.series} previous={prevSeries} every={every} upTo={upTo} />
        </div>
      </div>

      <div className="dgrid">
        <Box title="Metode Pembayaran" href={laporan}>
          <Bars rows={r.byMethod} />
        </Box>
        <Box title="Jenis Order" href={laporan}>
          <Bars rows={r.byType} />
        </Box>
        <Box title="Penjualan per Kategori" href={laporan}>
          <Bars rows={r.byCategory} />
        </Box>
        <Box title="Produk Terlaris" href={laporan}>
          <Bars rows={r.topProducts} money={false} />
        </Box>
        <Box title="Penjualan per Kasir" href="/shift">
          <Bars rows={r.byCashier} />
        </Box>
        {multi && !pick && (
          <Box title="Penjualan per Outlet">
            <Bars rows={r.byOutlet} />
          </Box>
        )}
        <Box title="Stok Terendah" href="/inventori">
          <Bars rows={low.slice(0, 5)} money={false} empty="Belum ada produk yang stoknya dihitung" />
        </Box>
      </div>
      <p className="dnote">Data dari penjualan lunas {multi ? (pick ? `outlet ${pick.name}` : "semua outlet") : ""}. Pembanding: periode sebelumnya ({period.prevFrom === period.prevTo ? short(period.prevFrom) : `${short(period.prevFrom)} - ${short(period.prevTo)}`}).</p>
    </div>
  );
}
