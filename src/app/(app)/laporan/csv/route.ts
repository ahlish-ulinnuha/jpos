import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/auth";
import { fmtDateTime } from "@/lib/dates";
import { netPayments, toCsv } from "@/lib/report";
import { loadReportSales, reportPeriod } from "@/lib/report-query";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session || session.role !== "OWNER") return new NextResponse("Khusus Owner", { status: 403 });
  const { from, to } = reportPeriod(Object.fromEntries(req.nextUrl.searchParams));
  const sales = await loadReportSales(session.outletId, from, to);
  const rows: (string | number | null)[][] = [
    ["Waktu", "No. Order", "Jenis", "Pelanggan", "Kasir", "Item", "Subtotal", "Diskon", "Total", "Pembayaran"],
    ...sales.map((s) => [
      fmtDateTime(s.paidAt ?? s.createdAt),
      s.number,
      s.orderType,
      s.customerName,
      s.user.name,
      s.items.map((i) => `${i.qty}x ${i.name}`).join("; "),
      s.subtotal,
      s.discount,
      s.total,
      Object.entries(netPayments(s))
        .map(([m, v]) => `${m} ${v}`)
        .join("; "),
    ]),
  ];
  return new NextResponse("﻿" + toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-${from}_${to}.csv"`,
    },
  });
}
