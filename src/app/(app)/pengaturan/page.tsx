import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { ReceiptView } from "@/components/receipt-view";
import { kitchenText, receiptText } from "@/lib/receipt";
import { orderNumber } from "@/lib/order-number";
import { saleToReceipt } from "@/lib/receipt-data";
import { Flash, type FlashParams } from "@/components/flash";
import { cleanTiers } from "@/lib/customer";
import { saveReceiptSettings } from "./actions";

export const dynamic = "force-dynamic";

const TIER_ROWS = 5;

export default async function PengaturanPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [outlet, categories] = await Promise.all([
    db.outlet.findUniqueOrThrow({ where: { id: session.outletId } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const tiers = cleanTiers(outlet.pointTiers);
  const defaultHeader = [outlet.brand.toUpperCase(), outlet.name, outlet.tagline].filter(Boolean).join("\n");

  // Contoh struk dengan pengaturan yang tersimpan: satu item seblak + satu item dari tiap bagian terpisah.
  const cat = (name: string) => categories.find((c) => c.name === name) ?? { name, sortOrder: 0, receiptSection: false };
  const sample = saleToReceipt(
    {
      number: orderNumber(outlet.code, "K1", new Date()),
      orderType: "Dine In",
      customerName: "Contoh",
      kuah: "K. Nyemek",
      rasa: "Pedas Manis",
      level: "Level 3",
      note: null,
      total: 21000,
      createdAt: new Date(),
      paidAt: new Date(),
      items: [
        { name: "Bakso Jumbo", qty: 2, price: 5000, product: { category: cat("Frozen") } },
        { name: "Es Teh Manis", qty: 1, price: 5000, product: { category: cat("Minuman") } },
        { name: "Pudding Coklat", qty: 1, price: 6000, product: { category: cat("Dessert") } },
      ],
      payments: [{ method: "Tunai", amount: 25000 }],
      user: { name: session.name },
    },
    outlet,
  );

  return (
    <div className="page">
      <div className="phead">
        <div>
          <h1>Pengaturan</h1>
          <p>Struk dan keamanan tablet untuk {outlet.name}</p>
        </div>
      </div>
      <Flash ok={sp.ok} error={sp.error} />
      <div className="settings">
        <form className="form" action={saveReceiptSettings}>
          <label className="full">
            Kepala struk
            <textarea name="receiptHeader" rows={4} defaultValue={outlet.receiptHeader ?? ""} placeholder={defaultHeader} />
            <small>Satu baris per baris, dicetak di tengah. Kosongkan untuk memakai nama toko dan outlet.</small>
          </label>
          <label className="full">
            Kata-kata penutup (acak)
            <textarea
              name="receiptMessages"
              rows={5}
              defaultValue={outlet.receiptMessages ?? ""}
              placeholder={"Terima kasih sudah jajan!\nPedasnya bikin nagih, sampai jumpa lagi!\nSemoga harimu sepedas seblak kami"}
            />
            <small>Satu kata-kata per baris. Setiap struk memilih satu secara acak, dicetak di atas kaki struk. Cetak ulang tetap memakai kata-kata yang sama.</small>
          </label>
          <label className="full">
            Kaki struk
            <textarea name="receiptFooter" rows={3} defaultValue={outlet.receiptFooter ?? ""} placeholder="Terima kasih!" />
            <small>Selalu dicetak paling bawah. Contoh: nomor WhatsApp, akun Instagram, atau info Wi-Fi.</small>
          </label>
          <label className="full">
            Kode outlet (2 huruf/angka)
            <input name="outletCode" defaultValue={outlet.code} pattern="[A-Za-z0-9]{2}" maxLength={2} required style={{ textTransform: "uppercase" }} />
            <small>Dipakai di nomor invoice: SBJ + kode outlet + kode kasir, contoh SBJ{outlet.code}K11797079238. Kode kasir diatur di Akun Kasir.</small>
          </label>
          <fieldset className="full points">
            <legend>Poin pelanggan</legend>
            <label>
              Cara hitung poin
              <select name="pointMode" defaultValue={outlet.pointMode === "TIER" ? "TIER" : "EVERY"}>
                <option value="EVERY">Kelipatan: setiap belanja Rp sekian = 1 poin</option>
                <option value="TIER">Tingkat pembelian: belanja minimal Rp sekian = sekian poin</option>
              </select>
            </label>
            <label className="p-every">
              Belanja Rp berapa = 1 poin
              <input name="pointEvery" inputMode="numeric" pattern="[0-9.]*" defaultValue={outlet.pointEvery || ""} placeholder="Contoh 10000. Kosongkan bila poin tidak bertambah otomatis" />
              <small>Contoh 10000: belanja Rp 25.000 dapat 2 poin.</small>
            </label>
            <div className="p-tier">
              <table className="list tiers">
                <thead>
                  <tr>
                    <th>Belanja minimal (Rp)</th>
                    <th>Dapat poin</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: TIER_ROWS }, (_, i) => tiers[i]).map((t, i) => (
                    <tr key={i}>
                      <td>
                        <input name="tierMin" inputMode="numeric" pattern="[0-9.]*" defaultValue={t?.min || ""} placeholder={["25000", "50000", "100000", "", ""][i]} aria-label={`Belanja minimal tingkat ${i + 1}`} />
                      </td>
                      <td>
                        <input name="tierPoints" inputMode="numeric" pattern="[0-9]*" defaultValue={t?.points || ""} placeholder={["1", "3", "7", "", ""][i]} aria-label={`Poin tingkat ${i + 1}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <small>Transaksi dapat poin dari tingkat tertinggi yang tercapai. Contoh di atas: belanja Rp 60.000 dapat 3 poin, di bawah Rp 25.000 tidak dapat poin. Baris kosong diabaikan.</small>
            </div>
            <small>Berlaku untuk pelanggan terdaftar yang dipilih di kasir, dihitung dari total setelah promo. Poin ditarik lagi bila transaksinya dibatalkan.</small>
          </fieldset>
          <label className="check full">
            <input type="checkbox" name="kasirCanHideProducts" defaultChecked={outlet.kasirCanHideProducts} /> Kasir boleh menyembunyikan/menampilkan produk di layar Kasir (menu Tampil Produk)
          </label>
          <label className="full">
            Kunci layar otomatis
            <select name="autoLockMinutes" defaultValue={outlet.autoLockMinutes}>
              {[1, 2, 3, 5, 10, 15, 30].map((m) => (
                <option key={m} value={m}>
                  Setelah {m} menit tidak dipakai
                </option>
              ))}
              <option value={0}>Tidak pernah</option>
            </select>
            <small>Tablet kembali ke layar PIN bila tidak disentuh, jadi kasir berikutnya masuk dengan PIN sendiri. Kasir yang sudah dibuka tetap berjalan. Keranjang yang belum disimpan ikut terhapus, jadi tekan Simpan bila ditinggal.</small>
          </label>
          <fieldset className="full sections">
            <legend>Cetak di bagian sendiri</legend>
            <small>Item dari kategori yang dicentang dicetak terpisah di bawah struk dengan judul kategorinya. Yang tidak dicentang dicetak campur.</small>
            <div>
              {categories.map((c) => (
                <label key={c.id} className="check">
                  <input type="checkbox" name="section" value={c.id} defaultChecked={c.receiptSection} /> {c.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="actions">
            <button className="btn primary" type="submit">
              Simpan
            </button>
          </div>
        </form>
        <div>
          <h2 className="ptitle">Contoh struk</h2>
          <ReceiptView text={receiptText(sample)} />
          <h2 className="ptitle" style={{ marginTop: 18 }}>Contoh cetakan dapur</h2>
          <ReceiptView text={kitchenText(sample)} />
        </div>
      </div>
    </div>
  );
}
