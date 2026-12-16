import Link from "next/link";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { ConfirmButton } from "@/components/confirm-button";
import { Flash, type FlashParams } from "@/components/flash";
import { describePromo, jakartaNow, toPromoRule } from "@/lib/promo";
import { deletePromo, togglePromo } from "./actions";

export const dynamic = "force-dynamic";

const short = (d: string) => new Date(`${d}T00:00:00+07:00`).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" });

export default async function PromoPage({ searchParams }: { searchParams: FlashParams }) {
  await requireOwner();
  const sp = await searchParams;
  const [promos, outlets] = await Promise.all([
    db.promo.findMany({ orderBy: [{ active: "desc" }, { createdAt: "desc" }] }),
    db.outlet.findMany({ select: { id: true, name: true } }),
  ]);
  const bonusIds = promos.map((p) => p.bonusProductId).filter((x): x is string => !!x);
  const names = new Map((await db.product.findMany({ where: { id: { in: [...new Set([...bonusIds, ...promos.flatMap((p) => p.productIds)])] } }, select: { id: true, name: true } })).map((p) => [p.id, p.name]));
  const outletName = new Map(outlets.map((o) => [o.id, o.name]));
  const today = jakartaNow().date;
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Promo</h1>
          <p>Promo per produk: potongan, bonus produk, atau harga coret untuk produk tertentu.</p>
        </div>
        <Link className="btn primary" href="/promo/baru">
          + Tambah Promo
        </Link>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="panel tscroll">
        <table className="list promos">
          <thead>
            <tr>
              <th>Nama promo</th>
              <th>Ketentuan</th>
              <th>Periode</th>
              <th>Aktivasi</th>
              <th>Status</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {promos.map((p) => {
              const ended = !!p.endDate && p.endDate < today;
              const products = p.productIds.map((id) => names.get(id)).filter(Boolean);
              return (
                <tr key={p.id} className={p.active && !ended ? "" : "muted"}>
                  <td>
                    <Link href={`/promo/${p.id}`}>{p.name}</Link>
                    <small className="sub">{p.outletIds.length ? p.outletIds.map((id) => outletName.get(id) ?? "?").join(", ") : "Semua outlet"}</small>
                  </td>
                  <td>
                    {describePromo(toPromoRule(p), p.bonusProductId ? names.get(p.bonusProductId) : null)}
                    <small className="sub">
                      {p.mode === "ALL" ? "Bundling: " : ""}
                      {products.slice(0, 3).join(", ")}
                      {products.length > 3 ? ` +${products.length - 3} produk` : ""}
                    </small>
                  </td>
                  <td>
                    {short(p.startDate)} – {p.endDate ? short(p.endDate) : "seterusnya"}
                    <small className="sub">
                      {p.startTime}–{p.endTime}
                      {p.days.length < 7 ? ` · ${p.days.length} hari/minggu` : ""}
                    </small>
                  </td>
                  <td>{p.activation === "AUTO" ? "Otomatis" : "Manual"}</td>
                  <td>
                    <form action={togglePromo.bind(null, p.id)}>
                      <button className={`tag ${p.active && !ended ? "" : "off"}`} title="Ketuk untuk mengubah">
                        {ended ? "Berakhir" : p.active ? "ON" : "OFF"}
                      </button>
                    </form>
                  </td>
                  <td className="r">
                    <form action={deletePromo.bind(null, p.id)}>
                      <ConfirmButton className="linkbtn" message={`Hapus promo "${p.name}"?`}>
                        Hapus
                      </ConfirmButton>
                    </form>
                  </td>
                </tr>
              );
            })}
            {!promos.length && (
              <tr>
                <td colSpan={6} className="empty">
                  Belum ada promo. Tekan <b>+ Tambah Promo</b> untuk membuat promo pertama.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
