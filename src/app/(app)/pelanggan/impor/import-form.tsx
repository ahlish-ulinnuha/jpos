"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseCsv } from "@/lib/csv";
import { parseCustomerRows, type CustomerRow } from "@/lib/customer";
import { num } from "@/lib/money";
import { readXlsx } from "@/lib/xlsx";
import { importCustomers } from "../actions";

type Preview = { table: string[][]; rows: CustomerRow[]; skipped: number; file: string };

/** File CSV dibaca sebagai tabel mentah, sama seperti sheet .xlsx. */
function csvTable(text: string): string[][] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = Object.keys(rows[0]);
  return [head, ...rows.map((r) => head.map((h) => r[h] ?? ""))];
}

export function ImportForm() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, start] = useTransition();
  const router = useRouter();

  async function pick(file: File | undefined) {
    setPreview(null);
    setError(null);
    if (!file) return;
    try {
      const table = /\.csv$/i.test(file.name) ? csvTable(await file.text()) : await readXlsx(await file.arrayBuffer());
      const parsed = parseCustomerRows(table);
      if ("error" in parsed) return setError(parsed.error);
      if (!parsed.rows.length) return setError("Tidak ada data pelanggan di file");
      setPreview({ table, ...parsed, file: file.name });
    } catch (e) {
      setError(e instanceof Error ? e.message : "File tidak bisa dibaca");
    }
  }

  function save() {
    if (!preview) return;
    start(async () => {
      const res = await importCustomers(preview.table);
      if (!res.ok) return setError(res.error);
      const { created, updated, phoneDropped } = res.data;
      const msg = `Impor selesai: ${num(created)} pelanggan baru, ${num(updated)} diperbarui${phoneDropped ? `, ${phoneDropped} nomor HP dikosongkan karena sudah dipakai pelanggan lain` : ""}`;
      router.push(`/pelanggan?ok=${encodeURIComponent(msg)}`);
    });
  }

  const points = preview?.rows.reduce((a, r) => a + r.points, 0) ?? 0;
  return (
    <div className="form" style={{ gridTemplateColumns: "1fr" }}>
      <label>
        File ekspor majoo
        <input type="file" accept=".xlsx,.csv" onChange={(e) => pick(e.target.files?.[0])} />
        <small>Di majoo: Pelanggan → Daftar Pelanggan → Ekspor. Pelanggan dicocokkan dari Kode Pelanggan, jadi impor ulang tidak membuat data ganda. Saldo poin mengikuti isi file.</small>
      </label>
      {error && (
        <div className="flash bad" role="alert">
          {error}
        </div>
      )}
      {preview && (
        <>
          <div className="flash ok" role="status">
            {preview.file}: {num(preview.rows.length)} pelanggan, total {num(points)} poin
            {preview.skipped ? ` · ${preview.skipped} baris dilewati (tanpa kode/nama atau kode ganda)` : ""}
          </div>
          <div className="panel tscroll" style={{ maxHeight: 360 }}>
            <table className="list">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama</th>
                  <th>No HP</th>
                  <th className="r">Poin</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.slice(0, 50).map((r) => (
                  <tr key={r.code}>
                    <td>{r.code}</td>
                    <td>{r.name}</td>
                    <td>{r.phone ?? "-"}</td>
                    <td className="r">{num(r.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {preview.rows.length > 50 && <p className="note">50 baris pertama ditampilkan.</p>}
          <div className="actions">
            <button className="btn primary" onClick={save} disabled={busy}>
              {busy ? "Mengimpor…" : `Impor ${num(preview.rows.length)} pelanggan`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
