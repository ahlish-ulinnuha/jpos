import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { exportFormat, exportResponse } from "@/lib/export";
import { reportPeriod } from "@/lib/report-query";
import { salesExportRows } from "@/lib/sales-export";

/** Ekspor daftar Penjualan (termasuk yang dibatalkan) ke Excel atau CSV. Khusus Admin. */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return new NextResponse("Khusus Admin", { status: 403 });
  const sp = req.nextUrl.searchParams;
  const { from, to } = reportPeriod({ dari: sp.get("dari") ?? sp.get("tanggal") ?? undefined, sampai: sp.get("sampai") ?? undefined });
  const rows = await salesExportRows({ outletId: session.outletId, from, to, q: sp.get("q")?.trim() || undefined, withVoid: true });
  return exportResponse(rows, from === to ? `penjualan-${from}` : `penjualan-${from}_${to}`, exportFormat(sp.get("format")), "Penjualan");
}
