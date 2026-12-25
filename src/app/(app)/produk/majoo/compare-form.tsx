"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { parseCsv } from "@/lib/csv";
import { num, rp } from "@/lib/money";
import type { Compared, DiffField } from "@/lib/majoo-products";
import { readXlsx } from "@/lib/xlsx";
import { applyMajoo, previewMajoo } from "./actions";

type Tab = "changed" | "majoo" | "jpos";

const FIELD_LABEL: Record<DiffField, string> = { price: "Harga jual", cost: "Harga modal", name: "Nama", category: "Kategori" };

function csvTable(text: string): string[][] {
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const head = Object.keys(rows[0]);
  return [head, ...rows.map((r) => head.map((h) => r[h] ?? ""))];
}

const money = (v: number | null) => (v === null ? "-" : rp(v));

export function MajooCompare() {
  const [table, setTable] = useState<string[][] | null>(null);
  const [file, setFile] = useState("");
  const [data, setData] = useState<{ compared: Compared; skipped: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("changed");
  const [upd, setUpd] = useState<Set<string>>(new Set());
  const [add, setAdd] = useState<Set<number>>(new Set());
  const [fields, setFields] = useState<Set<DiffField>>(new Set(["price", "cost"]));
  const [busy, start] = useTransition();
  const router = useRouter();

  function pick(f: File | undefined) {
    setData(null);
    setError(null);
    if (!f) return;
    start(async () => {
      try {
        const t = /\.csv$/i.test(f.name) ? csvTable(await f.text()) : await readXlsx(await f.arrayBuffer());
        const res = await previewMajoo(t);
        if (!res.ok) return setError(res.error);
        setTable(t);
        setFile(f.name);
        setData(res.data);
        setUpd(new Set(res.data.compared.changed.filter((c) => c.diff.includes("price")).map((c) => c.jpos.id)));
        setAdd(new Set());
        setTab(res.data.compared.changed.length ? "changed" : "majoo");
      } catch (e) {
        setError(e instanceof Error ? e.message : "File tidak bisa dibaca");
      }
    });
  }

  function save() {
    if (!table) return;
    start(async () => {
      const res = await applyMajoo(table, { update: [...upd], fields: [...fields], add: [...add] });
      if (!res.ok) return setError(res.error);
      const { updated, added } = res.data;
      router.push(`/produk?ok=${encodeURIComponent(`Selesai: ${num(updated)} produk disamakan dengan majoo, ${num(added)} produk baru ditambahkan`)}`);
    });
  }

  const toggle = <T,>(set: Set<T>, v: T, on: boolean) => {
    const n = new Set(set);
    if (on) n.add(v);
    else n.delete(v);
    return n;
  };

  const c = data?.compared;
  // Produk yang benar-benar berubah dengan kolom yang dicentang.
  const willUpdate = c ? c.changed.filter((x) => upd.has(x.jpos.id) && x.diff.some((f) => fields.has(f))).length : 0;
  const count = (f: DiffField) => c?.changed.filter((x) => x.diff.includes(f)).length ?? 0;

  return (
    <div className="form" style={{ gridTemplateColumns: "1fr" }}>
      <label>
        File ekspor majoo
        <input type="file" accept=".xlsx,.csv" onChange={(e) => pick(e.target.files?.[0])} disabled={busy} />
        <small>
          Di majoo: Produk → Daftar Produk → Ekspor. Produk dicocokkan dari SKU, atau dari nama bila SKU berbeda. Belum ada yang diubah sampai
          Anda menekan tombol simpan di bawah.
        </small>
      </label>
      {busy && !data && <p className="note">Membaca file…</p>}
      {error && (
        <div className="flash bad" role="alert">
          {error}
        </div>
      )}
      {c && (
        <>
          <div className="flash ok" role="status">
            {file}: {num(c.same)} produk sama · {num(c.changed.length)} beda · {num(c.onlyMajoo.length)} hanya di majoo · {num(c.onlyJpos.length)} hanya di JPOS
            {data.skipped ? ` · ${data.skipped} baris dilewati` : ""}
          </div>
          <div className="dnav" style={{ borderTop: 0, paddingTop: 0 }}>
            {(
              [
                ["changed", `Beda (${num(c.changed.length)})`],
                ["majoo", `Hanya di majoo (${num(c.onlyMajoo.length)})`],
                ["jpos", `Hanya di JPOS (${num(c.onlyJpos.length)})`],
              ] as const
            ).map(([k, label]) => (
              <button key={k} type="button" className={`chip${tab === k ? " on" : ""}`} onClick={() => setTab(k)}>
                {label}
              </button>
            ))}
          </div>

          {tab === "changed" && (
            <>
              <div className="majoo-fields">
                <span className="note">Samakan kolom:</span>
                {(["price", "cost", "name", "category"] as const).map((f) => (
                  <label className="check" key={f}>
                    <input type="checkbox" checked={fields.has(f)} onChange={(e) => setFields(toggle(fields, f, e.target.checked))} /> {FIELD_LABEL[f]} ({num(count(f))})
                  </label>
                ))}
              </div>
              <div className="panel tscroll" style={{ maxHeight: 420 }}>
                <table className="list">
                  <thead>
                    <tr>
                      <th>
                        <input
                          type="checkbox"
                          aria-label="Pilih semua"
                          checked={c.changed.length > 0 && upd.size === c.changed.length}
                          onChange={(e) => setUpd(e.target.checked ? new Set(c.changed.map((x) => x.jpos.id)) : new Set())}
                        />
                      </th>
                      <th>Produk JPOS</th>
                      <th>SKU</th>
                      <th className="r">Harga JPOS</th>
                      <th className="r">Harga majoo</th>
                      <th>Beda lainnya</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.changed.map((x) => {
                      const d = x.majoo.price - x.jpos.price;
                      return (
                        <tr key={x.jpos.id}>
                          <td>
                            <input type="checkbox" aria-label={`Pilih ${x.jpos.name}`} checked={upd.has(x.jpos.id)} onChange={(e) => setUpd(toggle(upd, x.jpos.id, e.target.checked))} />
                          </td>
                          <td>
                            {x.jpos.name}
                            {x.by === "name" && <small className="note"> · cocok dari nama</small>}
                          </td>
                          <td>{x.jpos.sku}</td>
                          <td className="r">{rp(x.jpos.price)}</td>
                          <td className="r">
                            {x.diff.includes("price") ? (
                              <>
                                <b>{rp(x.majoo.price)}</b>
                                <div>
                                  <small className={d > 0 ? "up" : "down"}>
                                    {d > 0 ? "+" : "-"}
                                    {rp(Math.abs(d))}
                                  </small>
                                </div>
                              </>
                            ) : (
                              <span className="note">sama</span>
                            )}
                          </td>
                          <td>
                            {x.diff.includes("name") && <div>Nama: {x.majoo.name}</div>}
                            {x.diff.includes("category") && (
                              <div>
                                Kategori: {x.jpos.category} → {x.majoo.category}
                              </div>
                            )}
                            {x.diff.includes("cost") && (
                              <div>
                                Modal: {money(x.jpos.cost)} → {money(x.majoo.cost)}
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                    {!c.changed.length && (
                      <tr>
                        <td colSpan={6} className="note">
                          Semua produk yang cocok sudah sama dengan majoo
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {tab === "majoo" && (
            <div className="panel tscroll" style={{ maxHeight: 420 }}>
              <table className="list">
                <thead>
                  <tr>
                    <th>
                      <input
                        type="checkbox"
                        aria-label="Pilih semua"
                        checked={c.onlyMajoo.length > 0 && add.size === c.onlyMajoo.length}
                        onChange={(e) => setAdd(e.target.checked ? new Set(c.onlyMajoo.map((m) => m.row)) : new Set())}
                      />
                    </th>
                    <th>Nama di majoo</th>
                    <th>Kategori</th>
                    <th>SKU</th>
                    <th className="r">Harga</th>
                  </tr>
                </thead>
                <tbody>
                  {c.onlyMajoo.map((m) => (
                    <tr key={m.row}>
                      <td>
                        <input type="checkbox" aria-label={`Tambah ${m.name}`} checked={add.has(m.row)} onChange={(e) => setAdd(toggle(add, m.row, e.target.checked))} />
                      </td>
                      <td>{m.name}</td>
                      <td>{m.category ?? "-"}</td>
                      <td>{m.sku ?? "-"}</td>
                      <td className="r">{rp(m.price)}</td>
                    </tr>
                  ))}
                  {!c.onlyMajoo.length && (
                    <tr>
                      <td colSpan={5} className="note">
                        Semua produk majoo sudah ada di JPOS
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}

          {tab === "jpos" && (
            <>
              <p className="note" style={{ textAlign: "left" }}>
                Produk ini ada di JPOS tapi tidak ditemukan di file majoo. Tidak ada yang diubah; cek manual di menu Produk bila perlu.
              </p>
              <div className="panel tscroll" style={{ maxHeight: 420 }}>
                <table className="list">
                  <thead>
                    <tr>
                      <th>Nama</th>
                      <th>Kategori</th>
                      <th>SKU</th>
                      <th className="r">Harga</th>
                    </tr>
                  </thead>
                  <tbody>
                    {c.onlyJpos.map((p) => (
                      <tr key={p.id}>
                        <td>{p.name}</td>
                        <td>{p.category}</td>
                        <td>{p.sku}</td>
                        <td className="r">{rp(p.price)}</td>
                      </tr>
                    ))}
                    {!c.onlyJpos.length && (
                      <tr>
                        <td colSpan={4} className="note">
                          Tidak ada
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </>
          )}

          <div className="actions">
            <button className="btn primary" onClick={save} disabled={busy || (!willUpdate && !add.size)}>
              {busy ? "Menyimpan…" : `Simpan: samakan ${num(willUpdate)} produk, tambah ${num(add.size)} produk`}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
