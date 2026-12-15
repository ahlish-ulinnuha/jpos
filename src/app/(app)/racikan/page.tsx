import { OptionType } from "@prisma/client";
import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { Flash, type FlashParams } from "@/components/flash";
import { LEVEL_CUSTOM, LEVEL_EXTRA_NAME, LEVEL_FREE_UP_TO } from "@/lib/racikan";
import { addOption, deleteOption, updateOption } from "./actions";

export const dynamic = "force-dynamic";

const SECTIONS: { type: OptionType; title: string; hint: string; example: string }[] = [
  { type: OptionType.KUAH, title: "Jenis Kuah", hint: "Pilihan kuah di keranjang Kasir untuk menu seblak.", example: "misal: K. Kental" },
  { type: OptionType.RASA, title: "Rasa", hint: "Pilihan rasa di keranjang Kasir untuk menu seblak.", example: "misal: Pedas Gurih" },
  {
    type: OptionType.LEVEL,
    title: "Level Pedas",
    hint: `Angka di nama menentukan biaya: Level 1 sampai ${LEVEL_FREE_UP_TO} gratis, tiap level di atasnya menambah 1x ${LEVEL_EXTRA_NAME}. Pilihan "${LEVEL_CUSTOM}" membuka kolom tulis level sendiri.`,
    example: "misal: Level 15",
  },
];

export default async function RacikanPage({ searchParams }: { searchParams: FlashParams }) {
  await requireOwner();
  const sp = await searchParams;
  const options = await db.orderOption.findMany({
    where: { type: { in: SECTIONS.map((s) => s.type) } },
    orderBy: [{ active: "desc" }, { sortOrder: "asc" }, { name: "asc" }],
  });
  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Pilihan Racikan</h1>
          <p>Atur jenis kuah, rasa, dan level pedas yang muncul di Kasir. Pilihan teratas jadi pilihan awal.</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      {SECTIONS.map((s) => {
        const rows = options.filter((o) => o.type === s.type);
        return (
          <section className="panel opts" key={s.type}>
            <h2>{s.title}</h2>
            <p className="muted">{s.hint}</p>
            <table className="list">
              <thead>
                <tr>
                  <th>Nama</th>
                  <th className="r">Urutan</th>
                  <th>Tampil di Kasir</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {rows.map((o) => {
                  const fid = `opt-${o.id}`;
                  return (
                    <tr key={o.id} className={o.active ? "" : "muted"}>
                      <td>
                        <input form={fid} name="name" defaultValue={o.name} maxLength={40} required aria-label="Nama" />
                      </td>
                      <td className="r">
                        <input form={fid} name="sortOrder" type="number" min={0} max={999} defaultValue={o.sortOrder} aria-label="Urutan" className="num" />
                      </td>
                      <td>
                        <input form={fid} name="active" type="checkbox" defaultChecked={o.active} aria-label="Tampil di Kasir" />
                      </td>
                      <td className="r">
                        <div className="inline end">
                          <form id={fid} action={updateOption.bind(null, o.id)}>
                            <button>Simpan</button>
                          </form>
                          <form action={deleteOption.bind(null, o.id)}>
                            <button className="ghost">Hapus</button>
                          </form>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={4} className="muted">
                      Belum ada pilihan.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
            <form action={addOption} className="inline add">
              <input type="hidden" name="type" value={s.type} />
              <input name="name" placeholder={`Tambah ${s.title.toLowerCase()} (${s.example})`} maxLength={40} required aria-label={`Nama ${s.title}`} />
              <input name="sortOrder" type="number" min={0} max={999} defaultValue={rows.reduce((m, o) => Math.max(m, o.sortOrder + 1), 0)} aria-label="Urutan" className="num" />
              <button>+ Tambah</button>
            </form>
          </section>
        );
      })}
    </div>
  );
}
