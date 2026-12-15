"use client";

import { ReceiptView } from "@/components/receipt-view";
import { PrintButtons } from "@/components/print-buttons";
import { kitchenText, receiptText, type ReceiptData } from "@/lib/receipt";

export function Struk({ receipt, onNew }: { receipt: ReceiptData; onNew: () => void }) {
  const text = receiptText(receipt);
  return (
    <div className="done-wrap">
      <h2>Transaksi berhasil</h2>
      <ReceiptView text={text} />
      <PrintButtons receipt={text} kitchen={kitchenText(receipt)} auto />
      <div className="btns">
        <button className="btn ghost" onClick={onNew}>
          Transaksi Baru
        </button>
      </div>
    </div>
  );
}
