import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { exportFormat, exportResponse } from "@/lib/export";
import { reportPeriod } from "@/lib/report-query";
import { salesExportRows } from "@/lib/sales-export";

/** Ekspor transaksi lunas dalam periode Laporan ke Excel (bawaan) atau CSV (`format=csv`). */
export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return new NextResponse("Khusus Admin", { status: 403 });
  const { from, to } = reportPeriod(Object.fromEntries(req.nextUrl.searchParams));
  const rows = await salesExportRows({ outletId: session.outletId, from, to });
  return exportResponse(rows, `laporan-${from}_${to}`, exportFormat(req.nextUrl.searchParams.get("format")), "Transaksi");
}
