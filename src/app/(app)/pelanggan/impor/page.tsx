import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { ImportForm } from "./import-form";

export default async function ImporPelangganPage() {
  await requireOwner();
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Impor Pelanggan</h1>
          <p>Dari file ekspor Data Pelanggan majoo (.xlsx) beserta saldo poinnya.</p>
        </div>
        <Link className="btn ghost" href="/pelanggan">
          Kembali
        </Link>
      </div>
      <ImportForm />
    </div>
  );
}
