import { NextResponse } from "next/server";
import { toCsv } from "./report";
import { xlsxFile, type Cell } from "./xlsx-write";

export type ExportFormat = "xlsx" | "csv";
export const exportFormat = (v: string | null | undefined): ExportFormat => (v === "csv" ? "csv" : "xlsx");

/** Kirim tabel sebagai unduhan Excel (.xlsx) atau CSV. `name` tanpa ekstensi. */
export function exportResponse(rows: Cell[][], name: string, format: ExportFormat, sheet = "Laporan") {
  if (format === "csv")
    return new NextResponse("\ufeff" + toCsv(rows.map((r) => r.map((c) => c ?? null))), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}.csv"` },
    });
  return new NextResponse(Buffer.from(xlsxFile(rows, sheet)), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${name}.xlsx"`,
    },
  });
}
