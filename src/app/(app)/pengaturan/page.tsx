import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { kitchenText, receiptText } from "@/lib/receipt";
import { saleToReceipt } from "@/lib/receipt-data";
import { Flash, type FlashParams } from "@/components/flash";
import { saveReceiptSettings } from "./actions";

export const dynamic = "force-dynamic";

export default async function PengaturanPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [outlet, categories] = await Promise.all([
    db.outlet.findUniqueOrThrow({ where: { id: session.outletId } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
  ]);
  const defaultHeader = [outlet.brand.toUpperCase(), outlet.name, outlet.tagline].filter(Boolean).join("\n");

  // Contoh struk dengan pengaturan yang tersimpan: satu item seblak + satu item dari tiap bagian terpisah.
  const cat = (name: string) => categories.find((c) => c.name === name) ?? { name, sortOrder: 0, receiptSection: false };
  const sample = saleToReceipt(
    {
      number: "CS/01/261211/0001",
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
          <p>Tampilan struk untuk {outlet.name}</p>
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
          <fieldset className="full sections">
            <legend>Hemat kertas</legend>
            <small>Huruf kecil memuat 42 karakter per baris (normal 32) dan jarak baris lebih rapat, jadi struk lebih pendek. Matikan bila hasil cetak printer terlalu kecil atau berantakan.</small>
            <div>
              <label className="check">
                <input type="checkbox" name="receiptSmall" defaultChecked={outlet.receiptSmall} /> Struk pakai huruf kecil
              </label>
              <label className="check">
                <input type="checkbox" name="kitchenSmall" defaultChecked={outlet.kitchenSmall} /> Cetakan dapur pakai huruf kecil
              </label>
            </div>
          </fieldset>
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
          <div className={sample.small ? "rcpt small" : "rcpt"}>{receiptText(sample)}</div>
          <h2 className="ptitle" style={{ marginTop: 18 }}>Contoh cetakan dapur</h2>
          <div className={sample.kitchenSmall ? "rcpt small" : "rcpt"}>{kitchenText(sample)}</div>
        </div>
      </div>
    </div>
  );
}
