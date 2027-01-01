import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/dates";
import { rp } from "@/lib/money";
import { ReceiptView } from "@/components/receipt-view";
import { kitchenText, receiptText } from "@/lib/receipt";
import { PrintButtons } from "@/components/print-buttons";
import { saleToReceipt } from "@/lib/receipt-data";
import { getReceiptLogo } from "@/lib/receipt-logo";
import { Flash, type FlashParams } from "@/components/flash";
import { NOTE_METHODS, PAYMENT_METHODS } from "@/lib/payment";
import { netPayments } from "@/lib/report";
import { requestLabel } from "@/lib/payment-request";
import { changePayment, decidePayment, setQrisNote, voidSale } from "../actions";

export default async function SaleDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const session = await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  const sale = await db.sale.findFirst({
    where: { id, outletId: session.outletId, status: { in: ["PAID", "VOID"] } },
    include: {
      items: { include: { product: { select: { category: { select: { name: true, sortOrder: true, receiptSection: true } } } } } },
      payments: true,
      user: { select: { name: true } },
      customer: { select: { points: true } },
      outlet: true,
    },
  });
  if (!sale) notFound();
  const receipt = saleToReceipt(sale, sale.outlet);
  const logo = await getReceiptLogo(sale.outletId);
  const text = receiptText(receipt);
  const net = netPayments(sale);
  const qris = sale.payments.filter((p) => NOTE_METHODS.includes(p.method));
  const request = sale.paymentRequest ? requestLabel(sale.paymentRequest) : null;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>
            {sale.number}
            {sale.callNumber ? <small className="note"> · Kode pesanan {sale.callNumber}{sale.callPart ? ` (pesanan ke-${sale.callPart})` : ""}</small> : null}
          </h1>
          <p>
            {sale.status === "VOID"
              ? `Dibatalkan ${sale.voidedAt ? fmtDateTime(sale.voidedAt) : ""}${sale.voidedByName ? ` oleh ${sale.voidedByName}` : ""}${
                  sale.voidApprovedByName && sale.voidApprovedByName !== sale.voidedByName ? `, disetujui ${sale.voidApprovedByName}` : ""
                }: ${sale.voidReason ?? ""}`
              : `Dibayar ${fmtDateTime(sale.paidAt ?? sale.createdAt)}${sale.paymentChangedAt ? ` · Metode bayar diubah ${fmtDateTime(sale.paymentChangedAt)}` : ""}${
                  sale.majooAt ? ` · Sudah di majoo (${fmtDateTime(sale.majooAt)}${sale.majooByName ? `, ${sale.majooByName}` : ""})` : " · Belum di majoo"
                }`}
          </p>
        </div>
        <Link className="btn ghost" href="/penjualan">
          ← Penjualan
        </Link>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
          <ReceiptView text={text} logo={logo} />
          {sale.status === "PAID" && <PrintButtons receipt={text} kitchen={kitchenText(receipt)} receiptLabel="Cetak Ulang Struk" logo={logo} />}
        </div>
        {sale.status === "PAID" && (
          <div style={{ flex: 1, minWidth: 260, display: "grid", gap: 16 }}>
            {qris.length > 0 && (
              <form className="form" style={{ gridTemplateColumns: "1fr" }} action={setQrisNote.bind(null, sale.id)}>
                <label>
                  Catatan QRIS
                  <input name="note" defaultValue={qris.find((p) => p.note)?.note ?? ""} maxLength={60} placeholder="Misal nama pengirim atau penanda outlet" />
                  <small>Penanda untuk mencocokkan mutasi QRIS bila beberapa outlet memakai kode QRIS yang sama.</small>
                </label>
                <div className="actions">
                  <button className="btn ghost" type="submit">
                    Simpan Catatan
                  </button>
                </div>
              </form>
            )}
            <form className="form" style={{ gridTemplateColumns: "1fr" }} action={changePayment.bind(null, sale.id)}>
              <label>Ubah metode pembayaran</label>
              {sale.paymentChangedAt && (
                <div className="note" style={{ textAlign: "left" }}>
                  Sudah diubah {fmtDateTime(sale.paymentChangedAt)} oleh {sale.paymentChangedByName}
                  {sale.paymentApprovedByName && sale.paymentApprovedByName !== sale.paymentChangedByName ? `, disetujui ${sale.paymentApprovedByName}` : ""}. Sebelumnya: {sale.paymentBefore}. Alasan:{" "}
                  {sale.paymentChangeReason}
                </div>
              )}
              <div className="pay-edit">
                {PAYMENT_METHODS.map((m) => (
                  <label key={m}>
                    {m}
                    <input name={`amt:${m}`} inputMode="numeric" defaultValue={net[m] ? String(net[m]) : ""} placeholder="0" autoComplete="off" />
                  </label>
                ))}
              </div>
              <small>
                Isi nominal tiap metode tanpa titik. Jumlahnya harus sama dengan total {rp(sale.total)}, misal QRIS {Math.ceil(sale.total / 2000) * 1000} + Tunai {sale.total - Math.ceil(sale.total / 2000) * 1000}.
              </small>
              <label>
                Alasan
                <input name="payReason" placeholder="Misal: tercatat tunai padahal QRIS" required maxLength={200} />
              </label>
              {request && (
                <div className="flash ok" style={{ margin: 0 }}>
                  Menunggu persetujuan Admin: {request} (diminta {sale.paymentRequestedByName}, {sale.paymentRequestedAt ? fmtDateTime(sale.paymentRequestedAt) : ""}). Alasan: {sale.paymentRequestReason}
                </div>
              )}
              {request && session.role === "OWNER" && (
                <div className="actions" style={{ justifyContent: "flex-start" }}>
                  <button className="btn primary" type="submit" formAction={decidePayment.bind(null, sale.id, true)} formNoValidate>
                    Setujui Permintaan
                  </button>
                  <button className="btn ghost" type="submit" formAction={decidePayment.bind(null, sale.id, false)} formNoValidate>
                    Tolak
                  </button>
                </div>
              )}
              <div className="actions">
                <button className="btn primary" type="submit">
                  {session.role === "OWNER" ? "Simpan Pembayaran" : request ? "Ganti Permintaan" : "Kirim ke Admin"}
                </button>
              </div>
              {session.role !== "OWNER" && <small>Perubahan baru berlaku setelah Admin menyetujuinya di halaman Penjualan.</small>}
            </form>
            <form className="form" style={{ gridTemplateColumns: "1fr" }} action={voidSale.bind(null, sale.id)}>
              <label>
                Batalkan transaksi
                <input name="reason" placeholder="Alasan, misal: salah input" required maxLength={200} />
              </label>
              {session.role !== "OWNER" && (
                <label>
                  PIN Admin (persetujuan)
                  <input name="adminPin" type="password" inputMode="numeric" pattern="\d{6}" maxLength={6} autoComplete="off" placeholder="6 angka" required />
                  <small>Pembatalan oleh kasir harus disetujui Admin. Minta Admin mengetik PIN-nya di sini.</small>
                </label>
              )}
              <div className="note" style={{ textAlign: "left" }}>
                Transaksi yang dibatalkan tidak dihitung di laporan, stok produk yang dipantau dikembalikan, dan poin pelanggan dari transaksi ini ditarik.
              </div>
              <div className="actions">
                <button className="btn ghost" type="submit" style={{ color: "#b42318" }}>
                  Batalkan Transaksi
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
