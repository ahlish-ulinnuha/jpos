import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { PointsForm } from "./points-form";

export default async function UpdatePoinPage() {
  await requireOwner();
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Update Poin dari majoo</h1>
          <p>Saldo poin pelanggan di JPOS diganti dengan poin di file ekspor Data Pelanggan majoo (.xlsx).</p>
        </div>
        <Link className="btn ghost" href="/pelanggan">
          Kembali
        </Link>
      </div>
      <PointsForm />
    </div>
  );
}
