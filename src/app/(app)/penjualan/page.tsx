import { methodLabel } from "@/lib/payment";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDate, fmtDateTime, isDateString, jakartaRange, todayJakarta } from "@/lib/dates";
import { rp } from "@/lib/money";
import { Flash } from "@/components/flash";
import { requestLabel } from "@/lib/payment-request";
import { netPayments } from "@/lib/report";
import { decidePayment, setMajoo } from "./actions";
import { SaleDetailButton, type SaleDetail } from "./sale-detail";

export default async function PenjualanPage({ searchParams }: { searchParams: Promise<{ tanggal?: string; q?: string; m?: string; ok?: string; error?: string }> }) {
  const session = await requireSession();
  const sp = await searchParams;
  const day = isDateString(sp.tanggal) ? sp.tanggal : todayJakarta();
  const q = sp.q?.trim() ?? "";
  const m = sp.m === "belum" || sp.m === "sudah" ? sp.m : "";
  const all = await db.sale.findMany({
    where: {
      outletId: session.outletId,
      status: { in: ["PAID", "VOID"] },
      paidAt: jakartaRange(day, day),
      ...(q
        ? { OR: [{ number: { contains: q, mode: "insensitive" } }, { customerName: { contains: q, mode: "insensitive" } }, { payments: { some: { note: { contains: q, mode: "insensitive" } } } }] }
        : {}),
    },
    orderBy: { paidAt: "desc" },
    include: { user: { select: { name: true } }, payments: { select: { method: true, amount: true, note: true } }, items: { select: { name: true, qty: true, price: true, note: true } } },
  });
  // Permintaan ubah pembayaran dari kasir (semua tanggal), hanya untuk Admin.
  const requests =
    session.role === "OWNER"
      ? await db.sale.findMany({
          where: { outletId: session.outletId, paymentRequest: { not: null } },
          orderBy: { paymentRequestedAt: "asc" },
          select: { id: true, number: true, total: true, paymentRequest: true, paymentRequestReason: true, paymentRequestedByName: true, paymentRequestedAt: true, payments: { select: { method: true, amount: true } } },
        })
      : [];
  // Penanda majoo: filter dihitung di sini agar ringkasan "belum dipindah" tetap tahu jumlah seluruhnya.
  const pending = all.filter((s) => s.status === "PAID" && !s.majooAt);
  const sales = m === "belum" ? pending : m === "sudah" ? all.filter((s) => s.majooAt) : all;
  const detail = (s: (typeof all)[number]): SaleDetail => ({
    id: s.id,
    number: s.number,
    time: fmtDateTime(s.paidAt ?? s.createdAt),
    status: s.status,
    customer: s.customerName ? (s.customerId ? s.customerName : `Guest - ${s.customerName}`) : "Tanpa nama",
    orderType: s.orderType,
    cashier: s.user.name,
    racik: [s.rasa, s.kuah, s.level].filter(Boolean).join(" - "),
    note: [s.extraKencur ? "Ekstra Kencur" : "", s.note?.trim() ?? ""].filter(Boolean).join(", "),
    items: s.items.map((i) => ({ name: i.name, qty: i.qty, price: i.price, note: i.note })),
    subtotal: s.subtotal,
    discount: s.discount,
    promoName: s.promoName,
    total: s.total,
    payments: s.payments.map((p) => ({ method: p.method, amount: p.amount, note: p.note })),
    voidInfo:
      s.status === "VOID"
        ? `Dibatalkan${s.voidedByName ? ` oleh ${s.voidedByName}` : ""}${s.voidApprovedByName && s.voidApprovedByName !== s.voidedByName ? `, disetujui ${s.voidApprovedByName}` : ""}${s.voidReason ? `: ${s.voidReason}` : ""}`
        : null,
  });
  const paid = all.filter((s) => s.status === "PAID");
  const link = (mm: string) => `/penjualan?${new URLSearchParams({ tanggal: day, ...(q ? { q } : {}), ...(mm ? { m: mm } : {}) })}`;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Penjualan</h1>
          <p>
            {fmtDate(day)} · {paid.length} transaksi · {rp(paid.reduce((a, s) => a + s.total, 0))}
          </p>
        </div>
        {session.role === "OWNER" && (
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <a className="btn primary" href={`/penjualan/ekspor?${new URLSearchParams({ tanggal: day, ...(q ? { q } : {}) })}`} download>
              Ekspor Excel
            </a>
            <a className="btn ghost" href={`/penjualan/ekspor?${new URLSearchParams({ tanggal: day, ...(q ? { q } : {}), format: "csv" })}`} download>
              CSV
            </a>
          </div>
        )}
      </div>
      <form className="filters" method="get">
        <input type="date" name="tanggal" defaultValue={day} aria-label="Tanggal" style={{ flex: "none", minWidth: 0 }} />
        <input name="q" defaultValue={q} placeholder="Cari nomor order atau nama pelanggan" aria-label="Cari" />
        {m && <input type="hidden" name="m" value={m} />}
        <button className="btn ghost" type="submit">
          Terapkan
        </button>
      </form>
      <Flash ok={sp.ok} error={sp.error} />
      {requests.length > 0 && (
        <div className="panel pay-req">
          <h2 className="ptitle">Permintaan ubah pembayaran ({requests.length})</h2>
          {requests.map((r) => (
            <div key={r.id} className="pay-req-row">
              <div>
                <Link href={`/penjualan/${r.id}`}>{r.number}</Link> · {rp(r.total)}
                <div>
                  {Object.entries(netPayments(r))
                    .map(([k, v]) => `${k} ${rp(v)}`)
                    .join(" + ")}{" "}
                  → <b>{requestLabel(r.paymentRequest!)}</b>
                </div>
                <small>
                  {r.paymentRequestedByName}, {r.paymentRequestedAt ? fmtDateTime(r.paymentRequestedAt) : ""} · {r.paymentRequestReason}
                </small>
              </div>
              <form className="pay-req-act">
                <button className="btn primary" formAction={decidePayment.bind(null, r.id, true)}>
                  Setujui
                </button>
                <button className="btn ghost" formAction={decidePayment.bind(null, r.id, false)}>
                  Tolak
                </button>
              </form>
            </div>
          ))}
        </div>
      )}
      <div className="majoo-bar">
        <div className="seg">
          <a className={m === "" ? "on" : ""} href={link("")}>Semua</a>
          <a className={m === "belum" ? "on" : ""} href={link("belum")}>Belum di majoo ({pending.length})</a>
          <a className={m === "sudah" ? "on" : ""} href={link("sudah")}>Sudah di majoo</a>
        </div>
        {pending.length > 0 && (
          <form action={setMajoo.bind(null, pending.map((s) => s.id), true)}>
            <button className="btn ghost" type="submit">
              Tandai {pending.length} transaksi sudah di majoo
            </button>
          </form>
        )}
      </div>
      <div className="panel tscroll">
        <table className="list">
          <thead>
            <tr>
              <th>Waktu</th>
              <th>No. order</th>
              <th>Pelanggan</th>
              <th>Pembelian</th>
              <th>Jenis</th>
              <th>Bayar</th>
              <th>Kasir</th>
              <th className="r">Total</th>
              <th>majoo</th>
            </tr>
          </thead>
          <tbody>
            {sales.map((s) => (
              <tr key={s.id} style={s.status === "VOID" ? { opacity: 0.55 } : undefined}>
                <td>{fmtDateTime(s.paidAt ?? s.createdAt).split(", ")[1]}</td>
                <td>
                  <Link href={`/penjualan/${s.id}`}>{s.number}</Link>
                  {s.callNumber ? <small className="note"> · No. {s.callNumber}{s.callPart ? ` (ke-${s.callPart})` : ""}</small> : null} {s.status === "VOID" && <span className="tag warn">Batal</span>}
                </td>
                <td>{s.customerName ? (s.customerId ? s.customerName : `Guest - ${s.customerName}`) : "-"}</td>
                <td>
                  <SaleDetailButton sale={detail(s)} />
                </td>
                <td>{s.orderType}</td>
                <td>{[...new Set(s.payments.map(methodLabel))].join(" + ")}</td>
                <td>{s.user.name}</td>
                <td className="r">{rp(s.total)}</td>
                <td>
                  {s.status === "PAID" && (
                    <form action={setMajoo.bind(null, [s.id], !s.majooAt)}>
                      <button
                        type="submit"
                        className={`tag majoo${s.majooAt ? "" : " off"}`}
                        title={s.majooAt ? `Ditandai ${fmtDateTime(s.majooAt)}${s.majooByName ? ` oleh ${s.majooByName}` : ""}. Klik untuk batalkan tanda.` : "Klik bila sudah diinput ke majoo"}
                      >
                        {s.majooAt ? "✓ Sudah" : "Belum"}
                      </button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
            {sales.length === 0 && (
              <tr>
                <td colSpan={9} className="empty">
                  {m ? "Tidak ada transaksi untuk filter ini" : "Belum ada transaksi pada tanggal ini"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
