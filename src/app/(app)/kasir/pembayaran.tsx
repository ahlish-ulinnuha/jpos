"use client";

import { useState } from "react";
import { rp } from "@/lib/money";
import { PAYMENT_METHODS, quickCash, summarize, validatePayments, type PaymentEntry, type PaymentMethod } from "@/lib/payment";
import type { Cart } from "@/lib/cart";

export function Pembayaran({
  cart,
  total,
  header,
  busy,
  onBack,
  onPay,
}: {
  cart: Cart;
  total: number;
  header: { number: string | null; customer: string; orderType: string; kuah: string | null; rasa: string | null; level: string | null };
  busy: boolean;
  onBack: () => void;
  onPay: (payments: PaymentEntry[], note: string) => void;
}) {
  const [method, setMethod] = useState<PaymentMethod>("Tunai");
  const [payments, setPayments] = useState<PaymentEntry[]>([]);
  const [custom, setCustom] = useState("");
  const [note, setNote] = useState("");
  const { remaining, change } = summarize(total, payments);
  const error = validatePayments(total, payments);

  const add = (amount: number) => amount > 0 && setPayments((p) => [...p, { method, amount }]);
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
                    {p.method} {rp(p.amount)} ✕
                  </button>
                ))}
              </div>
            )}
            {remaining > 0 && (
              <div className="qc">
                {options.map((v, k) => (
                  <button key={v} className="chip" onClick={() => add(v)}>
                    {method === "Tunai" ? (k === 0 ? "Uang Pas" : rp(v)) : `Bayar ${rp(v)}`}
                  </button>
                ))}
                {method === "Tunai" && (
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
                      placeholder="Nominal lainnya"
                      value={custom}
                      onChange={(e) => setCustom(e.target.value.replace(/\D/g, ""))}
                      aria-label="Nominal lainnya"
                    />
                    <button className="chip on" disabled={!custom}>
                      Tambah
                    </button>
                  </form>
                )}
              </div>
            )}
            {remaining > 0 && payments.length > 0 && <div className="note">Sisa tagihan bisa dibayar dengan metode lain (split payment).</div>}
            <div className="notebox">
              <textarea placeholder="Catatan (opsional), misal: tanpa sayur" value={note} onChange={(e) => setNote(e.target.value)} aria-label="Catatan" />
            </div>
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
            <span>{[header.kuah, header.rasa].filter(Boolean).join(" · ")}</span>
            <span>{header.level}</span>
          </div>
        )}
        <div className="items">
          {cart.map((l) => (
            <div className="it" key={l.productId}>
              <span>{l.qty}</span>
              <div>{l.name}</div>
              <div className="pr">{rp(l.price * l.qty)}</div>
            </div>
          ))}
        </div>
        <button className={`pay ${error ? "" : "done"}`} disabled={!!error || busy} onClick={() => onPay(payments, note)}>
          <span>{busy ? "Memproses…" : "Proses Bayar"}</span>
          <span>›</span>
        </button>
      </aside>
    </div>
  );
}
