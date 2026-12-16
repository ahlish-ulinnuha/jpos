"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { DAY_NAMES, PROMO_KINDS, type PromoKind } from "@/lib/promo";
import type { PromoInput } from "@/lib/promo-form";

type Product = { id: string; name: string; price: number; category: string };

const dots = (n: number) => (n ? n.toLocaleString("id-ID") : "");

/** Isian Rupiah dengan titik ribuan; nilai angka dikirim lewat input tersembunyi. */
function Money({ name, value, onChange, placeholder }: { name: string; value: number; onChange: (n: number) => void; placeholder?: string }) {
  return (
    <>
      <input
        inputMode="numeric"
        value={value ? `Rp ${dots(value)}` : ""}
        placeholder={placeholder ?? "Rp 0"}
        onChange={(e) => onChange(Number(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10)) || 0)}
      />
      <input type="hidden" name={name} value={value || ""} />
    </>
  );
}

/** Cari produk lalu tambahkan; `single` untuk memilih satu produk (bonus). */
function ProductPicker({ products, selected, onChange, single = false }: { products: Product[]; selected: string[]; onChange: (ids: string[]) => void; single?: boolean }) {
  const [q, setQ] = useState("");
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const term = q.trim().toLowerCase();
  const hits = term.length < 2 ? [] : products.filter((p) => !selected.includes(p.id) && (p.name.toLowerCase().includes(term) || p.category.toLowerCase().includes(term))).slice(0, 12);
  return (
    <div className="picker">
      <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={single ? "Cari produk bonus…" : "+ Pilih produk: ketik nama atau kategori"} />
      {hits.length > 0 && (
        <div className="hits">
          {hits.map((p) => (
            <button
              type="button"
              key={p.id}
              onClick={() => {
                onChange(single ? [p.id] : [...selected, p.id]);
                setQ("");
              }}
            >
              <span>{p.name}</span>
              <small>
                {p.category} · Rp {dots(p.price) || 0}
              </small>
            </button>
          ))}
        </div>
      )}
      {term.length >= 2 && !hits.length && <div className="hint">Produk tidak ditemukan</div>}
      {selected.length > 0 && (
        <div className="picked">
          {selected.map((id) => (
            <span key={id}>
              {byId.get(id)?.name ?? "Produk dihapus"}
              <button type="button" aria-label="Hapus" onClick={() => onChange(selected.filter((x) => x !== id))}>
                ×
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function Radio<T extends string>({ name, value, current, onPick, title, sub }: { name: string; value: T; current: T; onPick: (v: T) => void; title: string; sub?: string }) {
  return (
    <label className={`ropt ${current === value ? "on" : ""}`}>
      <input type="radio" name={name} value={value} checked={current === value} onChange={() => onPick(value)} />
      <span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
    </label>
  );
}

export function PromoForm({
  action,
  outlets,
  products,
  today,
  promo,
}: {
  action: (f: FormData) => void;
  outlets: { id: string; name: string }[];
  products: Product[];
  today: string;
  promo: PromoInput | null;
}) {
  const [step, setStep] = useState<1 | 2>(1);
  const [name, setName] = useState(promo?.name ?? "");
  const [activation, setActivation] = useState<"AUTO" | "MANUAL">(promo?.activation ?? "AUTO");
  const [days, setDays] = useState<number[]>(promo?.days ?? [1, 2, 3, 4, 5, 6, 7]);
  const [kind, setKind] = useState<PromoKind>(promo?.kind ?? "AMOUNT");
  const [value, setValue] = useState(promo?.value ?? 0);
  const [maxDiscount, setMaxDiscount] = useState(promo?.maxDiscount ?? 0);
  const [basis, setBasis] = useState<"MIN_PURCHASE" | "MIN_QTY">(promo?.basis ?? "MIN_QTY");
  const [minValue, setMinValue] = useState(promo?.minValue ?? 1);
  const [productIds, setProductIds] = useState<string[]>(promo?.productIds ?? []);
  const [mode, setMode] = useState<"ANY" | "ALL">(promo?.mode ?? "ANY");
  const [bonus, setBonus] = useState<string[]>(promo?.bonusProductId ? [promo.bonusProductId] : []);
  const allDays = days.length === 7;

  return (
    <form className="promo-form" action={action}>
      <nav className="psteps" aria-label="Langkah">
        <button type="button" className={step === 1 ? "on" : ""} onClick={() => setStep(1)}>
          <i>1</i> Informasi Promo
        </button>
        <button type="button" className={step === 2 ? "on" : ""} onClick={() => setStep(2)}>
          <i>2</i> Ketentuan Promo
        </button>
      </nav>

      {/* Kedua bagian tetap ada di form (hanya disembunyikan), supaya semua isian ikut terkirim. */}
      <section className="panel pcard2" hidden={step !== 1}>
        <h2>Informasi Promo</h2>
        <div className="frow">
          <span className="fl">Outlet</span>
          <div>
            <div className="checks">
              {outlets.map((o) => (
                <label key={o.id}>
                  <input type="checkbox" name="outletIds" value={o.id} defaultChecked={promo?.outletIds.includes(o.id)} /> {o.name}
                </label>
              ))}
            </div>
            <small className="hint">Tidak dicentang semua = berlaku di semua outlet.</small>
          </div>
        </div>
        <div className="frow">
          <span className="fl">Status Promo</span>
          <label className="switch">
            <input type="checkbox" name="active" defaultChecked={promo?.active ?? true} />
            <span>Aktif</span>
          </label>
        </div>
        <div className="frow">
          <label className="fl" htmlFor="pname">
            Nama Promo*
          </label>
          <div>
            <input id="pname" name="name" value={name} onChange={(e) => setName(e.target.value.slice(0, 45))} maxLength={45} placeholder="Contoh: Promo Akhir Tahun" />
            <small className="hint count">{name.length}/45</small>
          </div>
        </div>
        <div className="frow">
          <label className="fl" htmlFor="pdesc">
            Deskripsi Promo
          </label>
          <textarea id="pdesc" name="description" defaultValue={promo?.description ?? ""} maxLength={300} rows={2} />
        </div>
        <div className="frow">
          <span className="fl">Aktivasi Promo*</span>
          <div className="ropts two">
            <Radio name="activation" value="AUTO" current={activation} onPick={setActivation} title="Otomatis" sub="Promo langsung terpakai di kasir saat syarat terpenuhi" />
            <Radio name="activation" value="MANUAL" current={activation} onPick={setActivation} title="Manual" sub="Kasir memilih promo lewat tombol Promo" />
          </div>
        </div>
        <div className="frow">
          <span className="fl">Durasi Promo*</span>
          <div className="grid2f">
            <label>
              Tanggal Mulai
              <input type="date" name="startDate" defaultValue={promo?.startDate ?? today} />
            </label>
            <label>
              Tanggal Berakhir (opsional)
              <input type="date" name="endDate" defaultValue={promo?.endDate ?? ""} />
            </label>
            <label>
              Jam Mulai
              <input type="time" name="startTime" defaultValue={promo?.startTime ?? "00:00"} />
            </label>
            <label>
              Jam Selesai
              <input type="time" name="endTime" defaultValue={promo?.endTime ?? "23:59"} />
            </label>
          </div>
        </div>
        <div className="frow">
          <span className="fl">Pilih Hari*</span>
          <div className="checks">
            <label className="all">
              <input type="checkbox" checked={allDays} onChange={() => setDays(allDays ? [] : [1, 2, 3, 4, 5, 6, 7])} /> Pilih Semua Hari
            </label>
            {DAY_NAMES.map((d, i) => (
              <label key={d}>
                <input type="checkbox" name="days" value={i + 1} checked={days.includes(i + 1)} onChange={() => setDays(days.includes(i + 1) ? days.filter((x) => x !== i + 1) : [...days, i + 1])} /> {d}
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="panel pcard2" hidden={step !== 2}>
        <h2>Ketentuan Promo</h2>
        <div className="frow">
          <span className="fl">Jenis Potongan*</span>
          <div className="ropts four">
            {PROMO_KINDS.map((k) => (
              <Radio key={k.value} name="kind" value={k.value} current={kind} onPick={setKind} title={k.label} />
            ))}
          </div>
        </div>
        {kind === "PERCENT" && (
          <div className="frow">
            <label className="fl" htmlFor="pval">
              Besaran Potongan*
            </label>
            <div className="grid2f">
              <label>
                Persen (%)
                <input id="pval" name="value" inputMode="numeric" value={value || ""} onChange={(e) => setValue(Math.min(100, Number(e.target.value.replace(/\D/g, "")) || 0))} placeholder="10" />
              </label>
              <label>
                Maksimal potongan (opsional)
                <Money name="maxDiscount" value={maxDiscount} onChange={setMaxDiscount} placeholder="Tanpa batas" />
              </label>
            </div>
          </div>
        )}
        {(kind === "AMOUNT" || kind === "PRICE") && (
          <div className="frow">
            <span className="fl">{kind === "PRICE" ? "Harga Coret*" : "Besaran Potongan*"}</span>
            <div>
              <Money name="value" value={value} onChange={setValue} />
              <small className="hint">{kind === "PRICE" ? "Harga baru per produk promo. Harga normal tampil dicoret di struk sebagai potongan." : "Potongan per transaksi; bila Berlaku Kelipatan dicentang, dikali jumlah kelipatan syarat."}</small>
            </div>
          </div>
        )}
        {kind === "BONUS" && (
          <div className="frow">
            <span className="fl">Produk Bonus*</span>
            <div>
              <ProductPicker products={products} selected={bonus} onChange={setBonus} single />
              <input type="hidden" name="bonusProductId" value={bonus[0] ?? ""} />
              <label className="inline-n">
                Jumlah bonus
                <input name="bonusQty" inputMode="numeric" defaultValue={promo?.bonusQty ?? 1} />
              </label>
            </div>
          </div>
        )}
        {(kind === "AMOUNT" || kind === "BONUS") && (
          <div className="frow">
            <span className="fl" />
            <label className="check1">
              <input type="checkbox" name="multiple" defaultChecked={promo?.multiple} /> Berlaku Kelipatan
              <small>{kind === "BONUS" ? "Bonus bertambah setiap kelipatan syarat" : "Potongan bertambah setiap kelipatan syarat"}</small>
            </label>
          </div>
        )}
        <div className="frow">
          <span className="fl">Promo Berdasarkan*</span>
          <div>
            <div className="ropts two">
              <Radio
                name="basis"
                value="MIN_PURCHASE"
                current={basis}
                onPick={(v) => {
                  setBasis(v);
                  setMinValue(0);
                }}
                title="Min Pembelian (Rp)"
              />
              <Radio
                name="basis"
                value="MIN_QTY"
                current={basis}
                onPick={(v) => {
                  setBasis(v);
                  setMinValue(1);
                }}
                title="Min Kuantitas (jumlah)"
              />
            </div>
            {basis === "MIN_PURCHASE" ? (
              <Money name="minValue" value={minValue} onChange={setMinValue} placeholder="Rp 0 (tanpa minimal)" />
            ) : (
              <input name="minValue" inputMode="numeric" value={minValue || ""} onChange={(e) => setMinValue(Number(e.target.value.replace(/\D/g, "").slice(0, 4)) || 0)} placeholder="1" />
            )}
            <small className="hint">Dihitung dari produk promo saja.</small>
          </div>
        </div>
        <div className="frow">
          <span className="fl">Produk Promo*</span>
          <div>
            <ProductPicker products={products} selected={productIds} onChange={setProductIds} />
            {productIds.map((id) => (
              <input key={id} type="hidden" name="productIds" value={id} />
            ))}
          </div>
        </div>
        <div className="frow">
          <span className="fl">Jenis Promo</span>
          <div className="ropts two">
            <Radio name="mode" value="ALL" current={mode} onPick={setMode} title="Promo Bundling" sub="Pelanggan harus membeli semua produk promo" />
            <Radio name="mode" value="ANY" current={mode} onPick={setMode} title="Promo Satuan" sub="Pelanggan boleh membeli salah satu produk promo" />
          </div>
        </div>
      </section>

      <div className="pfoot">
        {step === 1 ? (
          <>
            <Link className="btn ghost" href="/promo">
              Batal
            </Link>
            <button key="next" type="button" className="btn primary" onClick={() => setStep(2)}>
              Selanjutnya
            </button>
          </>
        ) : (
          <>
            <button key="back" type="button" className="btn ghost" onClick={() => setStep(1)}>
              Kembali
            </button>
            {/* key berbeda: tanpa ini React memakai ulang tombol "Selanjutnya" dan form ikut terkirim. */}
            <button key="save" className="btn primary">
              Simpan
            </button>
          </>
        )}
      </div>
    </form>
  );
}
