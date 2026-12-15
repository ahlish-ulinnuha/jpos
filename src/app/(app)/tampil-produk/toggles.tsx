"use client";

import { useMemo, useState } from "react";
import { useToast } from "@/components/toast";
import { rp } from "@/lib/money";
import { setProductHidden } from "./actions";

type Item = { id: string; name: string; price: number; category: string; hiddenBy: string | null };

export function ProductToggles({ categories, products }: { categories: string[]; products: Item[] }) {
  const toast = useToast();
  const [items, setItems] = useState(products);
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("");
  const [onlyHidden, setOnlyHidden] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return items.filter((p) => (!cat || p.category === cat) && (!onlyHidden || p.hiddenBy) && (!term || p.name.toLowerCase().includes(term)));
  }, [items, q, cat, onlyHidden]);
  const hiddenCount = items.filter((p) => p.hiddenBy).length;

  async function toggle(p: Item) {
    const hide = !p.hiddenBy;
    setBusy(p.id);
    const res = await setProductHidden(p.id, hide);
    setBusy(null);
    if (!res.ok) return toast(res.error);
    setItems((all) => all.map((x) => (x.id === p.id ? { ...x, hiddenBy: hide ? "Anda" : null } : x)));
    toast(hide ? `${p.name} disembunyikan dari Kasir` : `${p.name} tampil lagi di Kasir`);
  }

  return (
    <>
      <div className="filters">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari nama produk" aria-label="Cari produk" />
        <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Kategori">
          <option value="">Semua kategori</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <label className="check">
          <input type="checkbox" checked={onlyHidden} onChange={(e) => setOnlyHidden(e.target.checked)} /> Hanya yang disembunyikan ({hiddenCount})
        </label>
      </div>
      <div className="panel tscroll">
        <table className="list">
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className={p.hiddenBy ? "muted" : ""}>
                <td>
                  <b>{p.name}</b>
                  <small style={{ display: "block", color: "var(--mute)" }}>
                    {p.category} · {rp(p.price)}
                    {p.hiddenBy ? ` · disembunyikan oleh ${p.hiddenBy}` : ""}
                  </small>
                </td>
                <td className="r">
                  <button className={`btn ${p.hiddenBy ? "primary" : "ghost"}`} style={{ padding: "6px 14px", minWidth: 110 }} disabled={busy === p.id} onClick={() => toggle(p)}>
                    {p.hiddenBy ? "Tampilkan" : "Sembunyikan"}
                  </button>
                </td>
              </tr>
            ))}
            {list.length === 0 && (
              <tr>
                <td colSpan={2} className="empty">
                  Produk tidak ditemukan
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  );
}
