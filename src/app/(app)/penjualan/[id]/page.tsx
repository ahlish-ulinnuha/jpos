import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { fmtDateTime } from "@/lib/dates";
import { ReceiptView } from "@/components/receipt-view";
import { kitchenText, receiptText } from "@/lib/receipt";
import { PrintButtons } from "@/components/print-buttons";
import { saleToReceipt } from "@/lib/receipt-data";
import { getReceiptLogo } from "@/lib/receipt-logo";
import { Flash, type FlashParams } from "@/components/flash";
import { voidSale } from "../actions";

export default async function SaleDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const session = await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  const sale = await db.sale.findFirst({
    where: { id, outletId: session.outletId, status: { in: ["PAID", "VOID"] } },
    include: { items: { include: { product: { select: { category: { select: { name: true, sortOrder: true, receiptSection: true } } } } } }, payments: true, user: { select: { name: true } }, customer: { select: { points: true } }, outlet: true },
  });
  if (!sale) notFound();
  const receipt = saleToReceipt(sale, sale.outlet);
  const logo = await getReceiptLogo(sale.outletId);
  const text = receiptText(receipt);
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{sale.number}</h1>
          <p>
            {sale.status === "VOID"
              ? `Dibatalkan ${sale.voidedAt ? fmtDateTime(sale.voidedAt) : ""}${sale.voidedByName ? ` oleh ${sale.voidedByName}` : ""}${
                  sale.voidApprovedByName && sale.voidApprovedByName !== sale.voidedByName ? `, disetujui ${sale.voidApprovedByName}` : ""
                }: ${sale.voidReason ?? ""}`
              : `Dibayar ${fmtDateTime(sale.paidAt ?? sale.createdAt)}${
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
          {sale.status === "PAID" && (
            <PrintButtons receipt={text} kitchen={kitchenText(receipt)} receiptLabel="Cetak Ulang Struk" logo={logo} />
          )}
        </div>
        {sale.status === "PAID" && (
          <form className="form" style={{ flex: 1, minWidth: 260, gridTemplateColumns: "1fr" }} action={voidSale.bind(null, sale.id)}>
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
        )}
      </div>
    </div>
  );
}
