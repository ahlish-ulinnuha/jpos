import Link from "next/link";
import { notFound } from "next/navigation";
import { requireSession } from "@/lib/auth";
import { PrintButtons } from "@/components/print-buttons";
import { rp } from "@/lib/money";
import { shiftReportText, shiftSummary } from "@/lib/shift-report";
import { loadShiftReport } from "@/lib/shift-report-data";
import { Flash, type FlashParams } from "@/components/flash";

export const dynamic = "force-dynamic";

export default async function ShiftReportPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: FlashParams }) {
  const session = await requireSession();
  const { id } = await params;
  const sp = await searchParams;
  const r = await loadShiftReport(id, session.outletId);
  if (!r) notFound();
  const s = shiftSummary(r);
  const text = shiftReportText(r);
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>{r.closedAt ? "Laporan Tutup Kasir" : "Laporan Sementara"}</h1>
          <p>
            {r.sales.length} transaksi · total {rp(s.total)} · tunai {rp(s.cash)} · nontunai {rp(s.nonCash)}
          </p>
        </div>
        <Link className="btn ghost" href="/shift">
          ← Buka/Tutup Kasir
        </Link>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div style={{ display: "grid", gap: 12, justifyItems: "center" }}>
        <div className="rcpt">{text}</div>
        <PrintButtons receipt={text} receiptLabel="Cetak Laporan" autoAlways={!!r.closedAt && sp.cetak === "1"} />
      </div>
    </div>
  );
}
