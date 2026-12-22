import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { buildProductReport } from "@/lib/product-report";
import { loadProductLines, productReportFilters } from "@/lib/product-report-query";
import { toCsv } from "@/lib/report";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return new NextResponse("Khusus Admin", { status: 403 });
  const f = productReportFilters(Object.fromEntries(req.nextUrl.searchParams), session.outletId);
  const r = buildProductReport(await loadProductLines(f), { grouping: f.grouping, metric: f.metric, from: f.from, to: f.to });
  const rows: (string | number | null)[][] = [
    ["Produk", "SKU", "Kategori", "Jumlah", "Penjualan (Rp)", "Jumlah Refund", "Refund (Rp)", "Laba Kotor (Rp)"],
    ...r.rows.map((p) => [p.name, p.sku, p.category, p.qty, p.sales, p.refundQty, p.refund, p.profit]),
    ["Total", "", "", r.totals.qty, r.totals.sales, r.totals.refundQty, r.totals.refund, r.totals.profitCoverage > 0 ? r.totals.profit : null],
  ];
  return new NextResponse("\ufeff" + toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="penjualan-produk-${f.from}_${f.to}.csv"`,
    },
  });
}
