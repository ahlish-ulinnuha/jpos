import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { MajooCompare } from "./compare-form";

export default async function BandingkanMajooPage() {
  await requireOwner();
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Bandingkan Produk majoo</h1>
          <p>Cocokkan harga dan data produk JPOS dengan file Ekspor Daftar Produk dari majoo (.xlsx atau .csv).</p>
        </div>
        <Link className="btn ghost" href="/produk">
          Kembali
        </Link>
      </div>
      <MajooCompare />
    </div>
  );
}
