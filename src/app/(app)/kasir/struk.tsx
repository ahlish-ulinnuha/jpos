"use client";

import { ReceiptView } from "@/components/receipt-view";
import { PrintButtons } from "@/components/print-buttons";
import type { ReceiptLogoView } from "@/lib/logo";
import { kitchenText, receiptText, type ReceiptData } from "@/lib/receipt";

export function Struk({ receipt, logo, onNew }: { receipt: ReceiptData; logo?: ReceiptLogoView | null; onNew: () => void }) {
  const text = receiptText(receipt);
  return (
    <div className="done-wrap">
      <h2>Transaksi berhasil</h2>
      <ReceiptView text={text} logo={logo} />
      <PrintButtons receipt={text} kitchen={kitchenText(receipt)} auto drawer logo={logo} />
      <div className="btns">
        <button className="btn ghost" onClick={onNew}>
          Transaksi Baru
        </button>
      </div>
    </div>
  );
}
