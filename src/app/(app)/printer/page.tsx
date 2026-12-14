import { requireSession } from "@/lib/auth";
import { PrinterSetup } from "./printer-setup";

export default async function PrinterPage() {
  await requireSession();
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Printer</h1>
          <p>Pengaturan ini berlaku untuk tablet ini saja, karena tiap tablet bisa punya printer sendiri.</p>
        </div>
      </div>
      <PrinterSetup />
    </div>
  );
}
