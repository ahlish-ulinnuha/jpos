"use client";

import { methodLabel } from "@/lib/payment";
import Link from "next/link";
import { useEffect, useState } from "react";
import { rp } from "@/lib/money";

export type SaleDetail = {
  id: string;
  number: string;
  time: string;
  status: string;
  customer: string;
  orderType: string;
  cashier: string;
  racik: string;
  note: string;
  items: { name: string; qty: number; price: number; note: string | null }[];
  subtotal: number;
  discount: number;
  promoName: string | null;
  total: number;
  payments: { method: string; amount: number; note?: string | null }[];
  voidInfo: string | null;
};

/** Tombol "N item" di daftar Penjualan yang membuka popup rincian pembelian. */
export function SaleDetailButton({ sale }: { sale: SaleDetail }) {
  const [open, setOpen] = useState(false);
  const qty = sale.items.reduce((a, i) => a + i.qty, 0);
  const paid = sale.payments.reduce((a, p) => a + p.amount, 0);

  useEffect(() => {
    if (!open) return;
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [open]);

  return (
    <>
      <button type="button" className="tag off sale-items" onClick={() => setOpen(true)} title="Lihat rincian pembelian">
        {qty} item
      </button>
      {open && (
        <div className="ov" onClick={() => setOpen(false)}>
          <div className="sheet sale-detail" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label={`Rincian ${sale.number}`}>
            <div className="sh">
              <h3>{sale.number}</h3>
              {sale.status === "VOID" && <span className="tag warn">Batal</span>}
              <button type="button" className="btn ghost" onClick={() => setOpen(false)} aria-label="Tutup">
                ✕
              </button>
            </div>
            <div className="sb">
              <div className="sd-meta">
                <span>{sale.time}</span>
                <span>{sale.customer}</span>
                <span>{sale.orderType}</span>
                <span>Kasir: {sale.cashier}</span>
              </div>
              {sale.voidInfo && <div className="sd-void">{sale.voidInfo}</div>}
              {(sale.racik || sale.note) && (
                <div className="sd-racik">
                  {sale.racik && <div>{sale.racik}</div>}
                  {sale.note && <b>Catatan: {sale.note}</b>}
                </div>
              )}
              <table className="list sd-items">
                <tbody>
                  {sale.items.map((i, k) => (
                    <tr key={k}>
                      <td className="q">{i.qty}x</td>
                      <td>
                        {i.name}
                        {i.note && <small>* {i.note}</small>}
                        <small>@ {rp(i.price)}</small>
                      </td>
                      <td className="r">{rp(i.qty * i.price)}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  {sale.discount > 0 && (
                    <>
                      <tr>
                        <td colSpan={2}>Subtotal</td>
                        <td className="r">{rp(sale.subtotal)}</td>
                      </tr>
                      <tr>
                        <td colSpan={2}>Diskon{sale.promoName ? ` (${sale.promoName})` : ""}</td>
                        <td className="r">-{rp(sale.discount)}</td>
                      </tr>
                    </>
                  )}
                  <tr className="sd-total">
                    <td colSpan={2}>Total</td>
                    <td className="r">{rp(sale.total)}</td>
                  </tr>
                  {sale.payments.map((p, k) => (
                    <tr key={k}>
                      <td colSpan={2}>{methodLabel(p)}</td>
                      <td className="r">{rp(p.amount)}</td>
                    </tr>
                  ))}
                  {paid > sale.total && (
                    <tr>
                      <td colSpan={2}>Kembalian</td>
                      <td className="r">{rp(paid - sale.total)}</td>
                    </tr>
                  )}
                </tfoot>
              </table>
              <div className="actions" style={{ marginTop: 12 }}>
                <Link className="btn ghost" href={`/penjualan/${sale.id}`}>
                  Buka struk & cetak ulang
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
