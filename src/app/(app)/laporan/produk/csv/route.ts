import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { buildProductReport } from "@/lib/product-report";
import { loadProductLines, productReportFilters } from "@/lib/product-report-query";
import { exportFormat, exportResponse } from "@/lib/export";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return new NextResponse("Khusus Admin", { status: 403 });
  const f = productReportFilters(Object.fromEntries(req.nextUrl.searchParams), session.outletId);
  const r = buildProductReport(await loadProductLines(f), { grouping: f.grouping, metric: f.metric, from: f.from, to: f.to });
  const rows = [
    ["Produk", "SKU", "Kategori", "Jumlah", "Penjualan (Rp)", "Jumlah Refund", "Refund (Rp)", "Laba Kotor (Rp)"],
    ...r.rows.map((p) => [p.name, p.sku, p.category, p.qty, p.sales, p.refundQty, p.refund, p.profit]),
    ["Total", "", "", r.totals.qty, r.totals.sales, r.totals.refundQty, r.totals.refund, r.totals.profitCoverage > 0 ? r.totals.profit : null],
  ];
  return exportResponse(rows, `penjualan-produk-${f.from}_${f.to}`, exportFormat(req.nextUrl.searchParams.get("format")), "Penjualan Produk");
}
