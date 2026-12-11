"use client";

import { kitchenText, rawbtUrl, receiptText, type ReceiptData } from "@/lib/receipt";

export function Struk({ receipt, onNew }: { receipt: ReceiptData; onNew: () => void }) {
  const text = receiptText(receipt);
  return (
    <div className="done-wrap">
      <h2>Transaksi berhasil</h2>
      <div className={receipt.small ? "rcpt small" : "rcpt"}>{text}</div>
      <div className="btns">
        <a className="btn primary" href={rawbtUrl(text, receipt.small)}>
          Cetak Struk
        </a>
        <a className="btn ghost" href={rawbtUrl(kitchenText(receipt), receipt.kitchenSmall)}>
          Cetak Dapur
        </a>
        <button className="btn ghost" onClick={onNew}>
          Transaksi Baru
        </button>
      </div>
      <div className="note">Cetak Struk dan Cetak Dapur membuka aplikasi RawBT di tablet, lalu dicetak ke printer Bluetooth RPP02. Cetak Dapur tanpa harga, untuk bagian dapur.</div>
    </div>
  );
}
