"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseCsv } from "@/lib/csv";
import { num } from "@/lib/money";
import { readXlsx } from "@/lib/xlsx";
import { applyPoints, previewPoints, type PointPreviewRow } from "../actions";

type Preview = { table: string[][]; rows: PointPreviewRow[]; skipped: number; file: string };
type Filter = "changed" | "new" | "all";

function csvTable(text: string): string[][] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = Object.keys(rows[0]);
  return [head, ...rows.map((r) => head.map((h) => r[h] ?? ""))];
}

export function PointsForm() {
  const [preview, setPreview] = useState<Preview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [addNew, setAddNew] = useState(true);
  const [filter, setFilter] = useState<Filter>("changed");
  const [busy, start] = useTransition();
  const router = useRouter();

  function pick(file: File | undefined) {
    setPreview(null);
    setError(null);
    if (!file) return;
    start(async () => {
      try {
        const table = /\.csv$/i.test(file.name) ? csvTable(await file.text()) : await readXlsx(await file.arrayBuffer());
        const res = await previewPoints(table);
        if (!res.ok) return setError(res.error);
        setPreview({ table, ...res.data, file: file.name });
      } catch (e) {
        setError(e instanceof Error ? e.message : "File tidak bisa dibaca");
      }
    });
  }

  function save() {
    if (!preview) return;
    start(async () => {
      const res = await applyPoints(preview.table, addNew);
      if (!res.ok) return setError(res.error);
      const { updated, unchanged, created, notFound } = res.data;
      const msg =
        `Update poin selesai: ${num(updated)} pelanggan diperbarui, ${num(unchanged)} sudah sama` +
        (created ? `, ${num(created)} pelanggan baru ditambahkan` : "") +
        (notFound ? `, ${num(notFound)} tidak ditemukan di JPOS` : "");
      router.push(`/pelanggan?ok=${encodeURIComponent(msg)}`);
    });
  }

  const rows = preview?.rows ?? [];
  const changed = rows.filter((r) => r.by && r.old !== r.points);
  const fresh = rows.filter((r) => !r.by);
  const shown = filter === "changed" ? changed : filter === "new" ? fresh : rows;
  const delta = changed.reduce((a, r) => a + r.points - r.old, 0);

  return (
    <div className="form" style={{ gridTemplateColumns: "1fr" }}>
      <label>
        File ekspor majoo
        <input type="file" accept=".xlsx,.csv" onChange={(e) => pick(e.target.files?.[0])} disabled={busy} />
        <small>
          Di majoo: Pelanggan → Daftar Pelanggan → Ekspor. Pelanggan dicocokkan dari Kode Pelanggan, atau dari nomor HP
          untuk pelanggan yang didaftarkan di JPOS. Hanya poin yang diganti; nama dan nomor HP di JPOS tidak diubah.
        </small>
      </label>
      {busy && !preview && <p className="note">Membaca file…</p>}
      {error && (
        <div className="flash bad" role="alert">
          {error}
        </div>
      )}
      {preview && (
        <>
          <div className="flash ok" role="status">
            {preview.file}: {num(rows.length)} pelanggan · {num(changed.length)} poinnya berubah (
            {delta >= 0 ? "+" : ""}
            {num(delta)} poin) · {num(rows.length - changed.length - fresh.length)} sudah sama · {num(fresh.length)} belum ada di JPOS
            {preview.skipped ? ` · ${preview.skipped} baris dilewati` : ""}
          </div>
          <div className="dnav" style={{ borderTop: 0, paddingTop: 0 }}>
            {(
              [
                ["changed", `Berubah (${num(changed.length)})`],
                ["new", `Belum ada (${num(fresh.length)})`],
                ["all", `Semua (${num(rows.length)})`],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" className={`chip${filter === k ? " on" : ""}`} onClick={() => setFilter(k)}>
                {label}
              </button>
            ))}
          </div>
          <div className="panel tscroll" style={{ maxHeight: 360 }}>
            <table className="list">
              <thead>
                <tr>
                  <th>Kode</th>
                  <th>Nama</th>
                  <th>No HP</th>
                  <th className="r">Poin JPOS</th>
                  <th className="r">Poin majoo</th>
                </tr>
              </thead>
              <tbody>
                {shown.slice(0, 100).map((r) => (
                  <tr key={r.code}>
                    <td>{r.code}</td>
                    <td>
                      {r.name}
                      {r.jposName && <small className="note"> · cocok No HP: {r.jposName}</small>}
                    </td>
                    <td>{r.phone ?? "-"}</td>
                    <td className="r">{r.by ? num(r.old) : <span className="note">baru</span>}</td>
                    <td className="r">
                      <b>{num(r.points)}</b>
                    </td>
                  </tr>
                ))}
                {!shown.length && (
                  <tr>
                    <td colSpan={5} className="note">
                      Tidak ada
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {shown.length > 100 && <p className="note">100 baris pertama ditampilkan.</p>}
          {fresh.length > 0 && (
            <label className="check">
              <input type="checkbox" checked={addNew} onChange={(e) => setAddNew(e.target.checked)} /> Tambahkan {num(fresh.length)}{" "}
              pelanggan yang belum ada di JPOS
            </label>
          )}
          <div className="actions">
            <button className="btn primary" onClick={save} disabled={busy || (!changed.length && !(addNew && fresh.length))}>
              {busy ? "Menyimpan…" : "Update Poin"}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
