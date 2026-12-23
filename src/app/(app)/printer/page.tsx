import { requireSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { DefaultOutlet } from "./default-outlet";
import { PrinterSetup } from "./printer-setup";

export default async function PrinterPage() {
  await requireSession();
  const outlets = await db.outlet.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Printer & Tablet</h1>
          <p>Pengaturan ini berlaku untuk tablet ini saja, karena tiap tablet bisa punya outlet dan printer sendiri.</p>
        </div>
      </div>
      {outlets.length > 1 && <DefaultOutlet outlets={outlets} />}
      <PrinterSetup />
    </div>
  );
}
