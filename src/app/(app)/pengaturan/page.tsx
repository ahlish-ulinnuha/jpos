import { requireOwner } from "@/lib/auth";
import { db } from "@/lib/db";
import { ReceiptView } from "@/components/receipt-view";
import { CALL_NOTE, CALL_TITLE, kitchenText, receiptText } from "@/lib/receipt";
import { orderNumber } from "@/lib/order-number";
import { saleToReceipt } from "@/lib/receipt-data";
import { Flash, type FlashParams } from "@/components/flash";
import { getReceiptLogo } from "@/lib/receipt-logo";
import { saveReceiptSettings } from "./actions";
import { LogoForm } from "./logo-form";

export const dynamic = "force-dynamic";

export default async function PengaturanPage({ searchParams }: { searchParams: FlashParams }) {
  const session = await requireOwner();
  const sp = await searchParams;
  const [outlet, categories, logo] = await Promise.all([
    db.outlet.findUniqueOrThrow({ where: { id: session.outletId } }),
    db.category.findMany({ orderBy: [{ sortOrder: "asc" }, { name: "asc" }] }),
    getReceiptLogo(session.outletId),
  ]);
  const defaultHeader = [outlet.brand.toUpperCase(), outlet.name, outlet.tagline].filter(Boolean).join("\n");

  // Contoh struk dengan pengaturan yang tersimpan: satu item seblak + satu item dari tiap bagian terpisah.
  const cat = (name: string) => categories.find((c) => c.name === name) ?? { name, sortOrder: 0, receiptSection: false };
  const sample = saleToReceipt(
    {
      number: orderNumber(outlet.code, "K1", new Date()),
      callNumber: 7,
      orderType: "Dine In",
      customerName: "Contoh",
      kuah: "K. Nyemek",
      rasa: "Pedas Manis",
      level: "Level 3",
      note: null,
      total: 26000,
      createdAt: new Date(),
      paidAt: new Date(),
      items: [
        { name: "Bakso Jumbo", qty: 2, price: 5000, product: { category: cat("Frozen") } },
        { name: "Es Teh Manis", qty: 1, price: 5000, product: { category: cat("Minuman") } },
        { name: "Pudding Coklat", qty: 1, price: 6000, product: { category: cat("Dessert") } },
        { name: "Makaroni Pedas", qty: 1, price: 5000, product: { category: cat("Snack") } },
      ],
      payments: [{ method: "Tunai", amount: 30000 }],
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
        <div style={{ display: "grid", gap: 20, minWidth: 0 }}>
        <LogoForm current={logo} />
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
          <label className="full">
            Poin pelanggan: pembagi poin (Rp)
            <input name="pointEvery" inputMode="numeric" pattern="[0-9.]*" defaultValue={outlet.pointEvery || ""} placeholder="Contoh 1000. Kosongkan bila poin tidak bertambah otomatis" />
            <small>Poin = total belanja dibagi angka ini (dibulatkan ke bawah). Contoh 1000: belanja Rp 10.000 dapat 10 poin, Rp 25.500 dapat 25 poin. Berlaku untuk pelanggan terdaftar yang dipilih di kasir, dari total setelah promo. Poin ditarik lagi bila transaksinya dibatalkan.</small>
          </label>
          <label className="check full">
            <input type="checkbox" name="kasirCanHideProducts" defaultChecked={outlet.kasirCanHideProducts} /> Kasir boleh menyembunyikan/menampilkan produk di layar Kasir (menu Tampil Produk)
          </label>
          <label className="check full">
            <input type="checkbox" name="kasirCanAddProducts" defaultChecked={outlet.kasirCanAddProducts} /> Kasir boleh menambah produk baru (menu Tambah Produk). Mengubah atau menghapus produk tetap khusus Admin.
          </label>
          <label className="full">
            Kode pesanan sampai
            <input name="callMax" inputMode="numeric" pattern="[0-9]*" defaultValue={outlet.callMax || ""} placeholder="Kosongkan bila tanpa batas" />
            <small>Sesuaikan dengan jumlah nomor di mesin/papan panggil. Contoh 20: nomor 1 sampai 20, lalu kembali ke 1. Mulai lagi dari 1 setiap hari.</small>
          </label>
          <label>
            Judul kode pesanan di struk
            <input name="callTitle" defaultValue={outlet.callTitle ?? ""} placeholder={CALL_TITLE} maxLength={32} />
          </label>
          <label>
            Kalimat di bawah nomor
            <input name="callNote" defaultValue={outlet.callNote ?? CALL_NOTE} placeholder="Opsional, misal: Tunggu dipanggil ya" maxLength={64} />
            <small>Hanya di struk pelanggan. Tiket dapur tetap &quot;KODE PESANAN&quot;. Emoji tidak bisa dicetak printer.</small>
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
            <small>Item dari kategori yang dicentang dicetak terpisah dengan judul kategorinya (di bawah atau di atas, lihat Urutan cetak). Yang tidak dicentang dicetak campur.</small>
            <div>
              {categories.map((c) => (
                <label key={c.id} className="check">
                  <input type="checkbox" name="section" value={c.id} defaultChecked={c.receiptSection} /> {c.name}
                </label>
              ))}
            </div>
            <label>
              Urutan cetak
              <select name="receiptSectionsFirst" defaultValue={outlet.receiptSectionsFirst ? "top" : "bottom"}>
                <option value="bottom">Item campur dulu, bagian sendiri di bawah</option>
                <option value="top">Bagian sendiri di atas, item campur di bawah pembatas</option>
              </select>
            </label>
            <label>
              Judul di bawah pembatas
              <input name="receiptMainTitle" defaultValue={outlet.receiptMainTitle ?? ""} placeholder="Seblak" maxLength={30} />
              <small>Dipakai bila bagian sendiri dicetak di atas. Urutan antar bagian (misal Minuman lalu Snack) mengikuti nomor urut di Kategori.</small>
            </label>
          </fieldset>
          <div className="actions">
            <button className="btn primary" type="submit">
              Simpan
            </button>
          </div>
        </form>
        </div>
        <div>
          <h2 className="ptitle">Contoh struk</h2>
          <ReceiptView text={receiptText(sample)} logo={logo} />
          <h2 className="ptitle" style={{ marginTop: 18 }}>Contoh cetakan dapur</h2>
          <ReceiptView text={kitchenText(sample)} />
        </div>
      </div>
    </div>
  );
}
