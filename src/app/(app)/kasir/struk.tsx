"use client";

import { rawbtUrl, receiptText, type ReceiptData } from "@/lib/receipt";

export function Struk({ receipt, onNew }: { receipt: ReceiptData; onNew: () => void }) {
  const text = receiptText(receipt);
  return (
    <div className="done-wrap">
      <h2>Transaksi berhasil</h2>
      <div className="rcpt">{text}</div>
      <div className="btns">
        <a className="btn primary" href={rawbtUrl(text)}>
          Cetak Struk
        </a>
        <button className="btn ghost" onClick={onNew}>
          Transaksi Baru
        </button>
      </div>
      <div className="note">Cetak Struk membuka aplikasi RawBT di tablet, lalu struk dicetak ke printer Bluetooth RPP02.</div>
    </div>
  );
}
