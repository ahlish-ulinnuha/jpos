"use client";

import { useMemo, useState } from "react";
import { addToCart, cartCount, cartTotal, changeQty, needsRacikan, type Cart } from "@/lib/cart";
import { rp } from "@/lib/money";
import { initials } from "@/lib/text";
import { useToast } from "@/components/toast";

export type KasirProduct = {
  id: string;
  name: string;
  sku: string;
  price: number;
  imageUrl: string | null;
  favorite: boolean;
  category: string;
};

const ALL = "Semua Kategori";
const FAV = "Favorit";
export const ORDER_TYPES = ["Makan di Tempat", "Bawa Pulang", "GoFood", "GrabFood", "ShopeeFood"];

export function Kasir({
  categories,
  products,
  kuahOptions,
  levelOptions,
}: {
  categories: string[];
  products: KasirProduct[];
  kuahOptions: string[];
  levelOptions: string[];
}) {
  const toast = useToast();
  const [cat, setCat] = useState(ALL);
  const [q, setQ] = useState("");
  const [cart, setCart] = useState<Cart>([]);
  const [orderType, setOrderType] = useState(ORDER_TYPES[0]);
  const [customer, setCustomer] = useState("");
  const [kuah, setKuah] = useState(kuahOptions[0] ?? "");
  const [level, setLevel] = useState(levelOptions.find((l) => l === "Level 1") ?? levelOptions[0] ?? "");
  const [modal, setModal] = useState<null | "jenis" | "pelanggan">(null);

  const hasFav = products.some((p) => p.favorite);
  const tabs = [ALL, ...(hasFav ? [FAV] : []), ...categories];

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    return products.filter(
      (p) =>
        (cat === ALL || (cat === FAV ? p.favorite : p.category === cat)) &&
        (term.length < 3 || p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)),
    );
  }, [products, cat, q]);

  const count = cartCount(cart);
  const total = cartTotal(cart);
  const racik = needsRacikan(cart) && (kuahOptions.length > 0 || levelOptions.length > 0);

  function clear() {
    setCart([]);
    setCustomer("");
  }

  return (
    <div className="main">
      <nav className="cats" aria-label="Kategori produk">
        {tabs.map((c) => (
          <button key={c} className={c === cat ? "on" : ""} onClick={() => setCat(c)}>
            {c}
          </button>
        ))}
      </nav>

      <section className="mid">
        <div className="search">
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ketik minimal 3 karakter atau scan barcode"
            autoComplete="off"
            aria-label="Cari produk"
            onKeyDown={(e) => {
              // Scanner barcode mengetik SKU lalu Enter: langsung masukkan ke keranjang.
              if (e.key !== "Enter") return;
              const hit = products.find((p) => p.sku.toLowerCase() === q.trim().toLowerCase());
              if (hit) {
                setCart((c) => addToCart(c, { productId: hit.id, name: hit.name, price: hit.price, category: hit.category }));
                setQ("");
              }
            }}
          />
        </div>
        <div className="grid">
          {list.map((p) => {
            const line = cart.find((l) => l.productId === p.id);
            return (
              <button
                key={p.id}
                className={`p ${line ? "in" : ""}`}
                onClick={() => setCart((c) => addToCart(c, { productId: p.id, name: p.name, price: p.price, category: p.category }))}
              >
                {line && <span className="q">{line.qty}</span>}
                <div className="ini">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {p.imageUrl ? <img src={p.imageUrl} alt="" /> : initials(p.name)}
                </div>
                <div className="n">{p.name}</div>
                <div className="h">{rp(p.price)}</div>
              </button>
            );
          })}
          {list.length === 0 && <div className="empty">Produk tidak ditemukan</div>}
        </div>
      </section>

      <aside className="cart" aria-label="Keranjang">
        <div className="crow">
          <button onClick={() => setModal("jenis")}>{orderType} ▾</button>
          <button onClick={() => setModal("pelanggan")}>{customer || "+ Pelanggan"}</button>
        </div>
        <div className="ono">
          <span>Order baru</span>
          <span>{count} item</span>
        </div>
        {racik && (
          <div className="racik">
            <label>
              Kuah
              <select value={kuah} onChange={(e) => setKuah(e.target.value)}>
                {kuahOptions.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
            <label>
              Level pedas
              <select value={level} onChange={(e) => setLevel(e.target.value)}>
                {levelOptions.map((k) => (
                  <option key={k}>{k}</option>
                ))}
              </select>
            </label>
          </div>
        )}
        <div className="items">
          {cart.map((l) => (
            <div className="it" key={l.productId}>
              <div className="qty">
                <button aria-label={`Kurangi ${l.name}`} onClick={() => setCart((c) => changeQty(c, l.productId, -1))}>
                  −
                </button>
                <span>{l.qty}</span>
                <button aria-label={`Tambah ${l.name}`} onClick={() => setCart((c) => changeQty(c, l.productId, 1))}>
                  +
                </button>
              </div>
              <div>{l.name}</div>
              <div className="pr">{rp(l.price * l.qty)}</div>
            </div>
          ))}
          {cart.length === 0 && <div className="empty">Silakan masukkan pesanan dari pelanggan</div>}
        </div>
        <div className="acts">
          <button style={{ color: "var(--red)" }} onClick={clear} disabled={!cart.length}>
            Hapus
          </button>
          <button onClick={() => toast("Simpan order hadir di update berikutnya")} disabled={!cart.length}>
            Simpan
          </button>
          <button onClick={() => toast("Promo masuk versi 2")}>Promo</button>
        </div>
        <button className="pay" disabled={!count} onClick={() => toast("Pembayaran hadir di update berikutnya")}>
          <span>
            <span className="badge">{count}</span>Bayar
          </span>
          <span>{rp(total)} ›</span>
        </button>
      </aside>

      {modal && (
        <div className="ov" onClick={() => setModal(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className="sh">
              <button aria-label="Tutup" style={{ fontSize: 20 }} onClick={() => setModal(null)}>
                ✕
              </button>
              <h3>{modal === "jenis" ? "Jenis Order" : "Nama Pelanggan"}</h3>
            </div>
            <div className="sb">
              {modal === "jenis" &&
                ORDER_TYPES.map((t) => (
                  <button
                    key={t}
                    className="lrow"
                    onClick={() => {
                      setOrderType(t);
                      setModal(null);
                    }}
                  >
                    <span>{t}</span>
                    <span>{t === orderType ? "✓" : ""}</span>
                  </button>
                ))}
              {modal === "pelanggan" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setModal(null);
                  }}
                >
                  <input className="field" autoFocus value={customer} onChange={(e) => setCustomer(e.target.value)} placeholder="Nama untuk dipanggil saat pesanan siap" />
                  <button className="chip on" style={{ width: "100%" }}>
                    Simpan nama
                  </button>
                  <div className="note">Data pelanggan & poin hadir di versi 2.</div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
