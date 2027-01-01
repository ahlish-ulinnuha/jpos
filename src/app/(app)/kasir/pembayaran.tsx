"use client";

import { useState } from "react";
import { num, rp } from "@/lib/money";
import { NOTE_METHODS, PAYMENT_METHODS, quickCash, summarize, validatePayments, type PaymentEntry, type PaymentMethod } from "@/lib/payment";
import type { Cart } from "@/lib/cart";

export function Pembayaran({
  cart,
  total,
  discount,
  header,
  busy,
  onBack,
  onPay,
}: {
  cart: Cart;
  total: number;
  /** Potongan promo, ditampilkan di ringkasan; `total` sudah dikurangi potongan. */
  discount?: { amount: number; name: string } | null;
  header: { number: string | null; customer: string; orderType: string; kuah: string | null; rasa: string | null; level: string | null; extraKencur?: boolean };
  busy: boolean;
  onBack: () => void;
  onPay: (payments: PaymentEntry[]) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("Tunai");
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [custom, setCustom] = useState("");
  /** Catatan QRIS (penanda), ikut tersimpan pada pembayaran QRIS yang ditambahkan. */
  const [payNote, setPayNote] = useState("");
  const withNote = NOTE_METHODS.includes(method);
  const { remaining, change } = summarize(total, payments);
  const error = validatePayments(total, payments);

  // Nontunai tidak boleh melebihi sisa tagihan (tidak ada kembalian), jadi nominalnya dibatasi ke sisa.
  const add = (amount: number) => amount > 0 && setPayments((p) => [...p, { method, amount: method === "Tunai" ? amount : Math.min(amount, remaining), ...(withNote && payNote.trim() ? { note: payNote.trim() } : {}) }]);
  const options = method === "Tunai" ? quickCash(remaining) : remaining > 0 ? [remaining] : [];

  return (
    <div className="bay">
      <section>
        <div className="bhead">
          <button onClick={onBack}>← Kembali ke keranjang</button>
        </div>
        <div className="sum">
          <div>
            <small>Total Tagihan</small>
            <b>{rp(total)}</b>
            {discount && (
              <em className="disc">
                Promo {discount.name} -{rp(discount.amount)}
              </em>
            )}
          </div>
          <div>
            <small>Sisa Tagihan</small>
            <b style={{ color: "var(--red)" }}>{rp(remaining)}</b>
          </div>
          <div>
            <small>Kembalian</small>
            <b style={{ color: "var(--grn)" }}>{rp(change)}</b>
          </div>
        </div>
        <div className="pm">
          <nav className="cats" aria-label="Metode pembayaran">
            {PAYMENT_METHODS.map((m) => (
              <button key={m} className={m === method ? "on" : ""} onClick={() => setMethod(m)}>
                {m}
              </button>
            ))}
          </nav>
          <div style={{ overflow: "auto" }}>
            {payments.length > 0 && (
              <div className="paid">
                {payments.map((p, k) => (
                  <button key={k} className="chip on" onClick={() => setPayments((ps) => ps.filter((_, i) => i !== k))} aria-label={`Hapus ${p.method} ${rp(p.amount)}`}>
                    {p.method}
                    {p.note ? ` (${p.note})` : ""} {rp(p.amount)} ✕
                  </button>
                ))}
              </div>
            )}
            {remaining > 0 && withNote && (
              <input
                className="field paynote"
                value={payNote}
                onChange={(e) => setPayNote(e.target.value.slice(0, 60))}
                placeholder={`Catatan ${method} (opsional), misal nama pengirim atau penanda outlet`}
                aria-label={`Catatan ${method}`}
              />
            )}
            {remaining > 0 && (
              <div className="qc">
                {options.map((v, k) => (
                  <button key={v} className="chip" onClick={() => add(v)}>
                    {method === "Tunai" ? (k === 0 ? "Uang Pas" : rp(v)) : `Bayar ${rp(v)}`}
                  </button>
                ))}
                <form
                  style={{ display: "flex", gap: 8, gridColumn: "1/-1" }}
                  onSubmit={(e) => {
                    e.preventDefault();
                    add(Number(custom));
                    setCustom("");
                  }}
                >
                  <input
                    className="field"
                    style={{ margin: 0 }}
                    inputMode="numeric"
                    placeholder={method === "Tunai" ? "Nominal lainnya" : `Nominal ${method} (sebagian)`}
                    // Tampil dengan titik ribuan (20.000); yang disimpan tetap angka polos.
                    value={custom ? num(Number(custom)) : ""}
                    onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").replace(/^0+/, "").slice(0, 10))}
                    aria-label="Nominal lainnya"
                  />
                  <button className="chip on" disabled={!custom}>
                    Tambah
                  </button>
                </form>
              </div>
            )}
            {remaining > 0 && (
              <div className="note">
                {payments.length > 0
                  ? "Sisa tagihan bisa dibayar dengan metode lain (split payment)."
                  : "Split payment: isi nominal sebagian (misal QRIS), tekan Tambah, lalu pilih metode lain (misal Tunai) untuk sisanya."}
              </div>
            )}
          </div>
        </div>
      </section>
      <aside className="cart">
        <div className="ono">
          <span>
            {header.customer || "Tanpa nama"} · {header.orderType}
          </span>
          <span>{header.number ?? "Order baru"}</span>
        </div>
        {(header.kuah || header.rasa || header.level) && (
          <div className="ono">
            <span>{[header.kuah, header.rasa, header.extraKencur && "Ekstra Kencur"].filter(Boolean).join(" · ")}</span>
            <span>{header.level}</span>
          </div>
        )}
        <div className="items">
          {cart.map((l) => (
            <div className="it" key={l.productId}>
              <span>{l.qty}</span>
              <div className="nm">
                {l.name}
                {l.note?.trim() && <small className="lnote has">{l.note}</small>}
              </div>
              <div className="pr">{rp(l.price * l.qty)}</div>
            </div>
          ))}
        </div>
        <button className={`pay ${error ? "" : "done"}`} disabled={!!error || busy} onClick={() => onPay(payments)}>
          <span>{busy ? "Memproses…" : "Proses Bayar"}</span>
          <span>›</span>
        </button>
      </aside>
    </div>
  );
}
