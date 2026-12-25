"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { OPEN_HELD_EVENT } from "@/components/app-shell";
import type { ReceiptLogoView } from "@/lib/logo";
import type { ReceiptData } from "@/lib/receipt";
import type { PaymentEntry } from "@/lib/payment";
import { checkout, claimHeldOrder, deleteHeldOrder, holdOrder, lastCallOrder, listHeldOrders, releaseHeldOrder, type HeldOrder } from "./actions";
import { quickAddCustomer, searchCustomers, type CustomerHit } from "../pelanggan/actions";
import { Pembayaran } from "./pembayaran";
import { Struk } from "./struk";
import { LEVEL_CUSTOM, levelExtraQty, ORDER_TYPES } from "@/lib/racikan";
import { addToCart, cartCount, cartTotal, changeQty, needsRacikan, setNote as setLineNote, type Cart, type CartLine } from "@/lib/cart";
import { num, rp } from "@/lib/money";
import { initials } from "@/lib/text";
import { useToast } from "@/components/toast";
import { BONUS_NOTE, bestAutoPromo, describePromo, evaluatePromo, type PromoRule } from "@/lib/promo";

export type KasirProduct = {
  id: string;
  name: string;
  sku: string;
  price: number;
  imageUrl: string | null;
  favorite: boolean;
  category: string;
  /** Jumlah terjual di outlet ini (30 hari terakhir). */
  sold: number;
};

const SORTS = { az: "Abjad A–Z", za: "Abjad Z–A", laris: "Terlaris" } as const;
type SortKey = keyof typeof SORTS;
const SORT_KEY = "jpos.kasir.sort";

const ALL = "Semua Kategori";
const FAV = "Favorit";

export function Kasir({
  categories,
  products,
  kuahOptions,
  rasaOptions,
  levelOptions,
  shiftOpen,
  levelExtra,
  outletId,
  promos,
  bonusProducts,
  receiptLogo,
}: {
  categories: string[];
  products: KasirProduct[];
  kuahOptions: string[];
  rasaOptions: string[];
  levelOptions: string[];
  shiftOpen: boolean;
  /** Produk Level++ untuk biaya level pedas di atas Level 3. */
  levelExtra: Omit<CartLine, "qty"> | null;
  outletId: string;
  /** Promo per produk yang aktif di outlet ini. */
  promos: PromoRule[];
  bonusProducts: Omit<CartLine, "qty">[];
  /** Logo di atas struk (Pengaturan), atau null. */
  receiptLogo: ReceiptLogoView | null;
}) {
  const toast = useToast();
  const [cat, setCat] = useState(ALL);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("az");
  // Pilihan urutan diingat per tablet.
  useEffect(() => {
    try {
      const v = localStorage.getItem(SORT_KEY);
      if (v && v in SORTS) setSort(v as SortKey);
    } catch {}
  }, []);
  function chooseSort(v: SortKey) {
    setSort(v);
    try {
      localStorage.setItem(SORT_KEY, v);
    } catch {}
  }
  const [cart, setCart] = useState<Cart>([]);
  const [orderType, setOrderType] = useState(ORDER_TYPES[0]);
  const [customer, setCustomer] = useState("");
  /** Pelanggan terdaftar yang dipilih (untuk poin); null = nama saja. */
  const [member, setMember] = useState<CustomerHit | null>(null);
  const [hits, setHits] = useState<CustomerHit[]>([]);
  /** Riwayat atas nama yang sama tanpa pelanggan terdaftar; null = belum dicari. */
  // undefined = belum dicari; false = nama belum terdaftar (pelanggan baru).
  const [registered, setRegistered] = useState<boolean | undefined>(undefined);
  const [newPhone, setNewPhone] = useState<string | null>(null);
  const [kuah, setKuah] = useState(kuahOptions[0] ?? "");
  const [rasa, setRasa] = useState(rasaOptions[0] ?? "");
  const [level, setLevel] = useState(levelOptions.find((l) => l === "Level 1") ?? levelOptions[0] ?? "");
  const [levelLain, setLevelLain] = useState("");
  const [extraKencur, setExtraKencur] = useState(false);
  /** Pesanan tambahan dengan nomor panggil sama seperti order ini (racikan beda, pelanggan sama). */
  const [sameCall, setSameCall] = useState<{ id: string; callNumber: number; customerName: string | null } | null>(null);
  const [note, setNote] = useState("");
  /** Produk di keranjang yang catatannya sedang diketik. */
  const [noteFor, setNoteFor] = useState<string | null>(null);
  const [modal, setModal] = useState<null | "jenis" | "pelanggan" | "held" | "promo">(null);
  // null = promo otomatis terbaik; "none" = tanpa promo; selain itu id promo yang dipilih kasir.
  const [promoPick, setPromoPick] = useState<string | null>(null);
  const [stage, setStage] = useState<"order" | "bayar" | "struk">("order");
  const [sale, setSale] = useState<{ id: string; number: string } | null>(null);
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);
  const [held, setHeld] = useState<HeldOrder[] | null>(null);
  const [busy, startBusy] = useTransition();
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  // Setelah muat ulang, samakan harga & nama di keranjang dengan data produk terbaru (server juga menghitung ulang saat bayar).
  useEffect(() => {
    const byId = new Map(products.map((p) => [p.id, p]));
    setCart((c) => {
      let changed = false;
      const next = c.map((l) => {
        const p = byId.get(l.productId);
        if (!p || (p.price === l.price && p.name === l.name)) return l;
        changed = true;
        return { ...l, price: p.price, name: p.name };
      });
      return changed ? next : c;
    });
  }, [products]);
  const params = useSearchParams();

  const openHeld = useCallback(() => {
    setModal("held");
    setHeld(null);
    listHeldOrders().then(setHeld);
  }, []);

  useEffect(() => {
    window.addEventListener(OPEN_HELD_EVENT, openHeld);
    return () => window.removeEventListener(OPEN_HELD_EVENT, openHeld);
  }, [openHeld]);

  useEffect(() => {
    if (params.get("akses")) {
      toast("Halaman itu khusus untuk Admin");
      router.replace("/kasir");
    }
    if (params.get("daftar")) {
      openHeld();
      router.replace("/kasir");
    }
  }, [params, openHeld, router, toast]);

  // Cari pelanggan terdaftar saat mengetik nama/nomor HP di jendela Nama Pembeli.
  useEffect(() => {
    if (modal !== "pelanggan" || member || customer.trim().length < 2) {
      setHits([]);
      setRegistered(undefined);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      searchCustomers(customer)
        .then((r) => {
          if (!live) return;
          setHits(r.hits);
          setRegistered(r.registered);
        })
        .catch(() => {});
    }, 250);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [modal, customer, member]);

  function pickMember(c: CustomerHit) {
    setMember(c);
    setCustomer(c.name);
    setNewPhone(null);
    setModal(null);
  }

  function registerMember() {
    startBusy(async () => {
      const res = await quickAddCustomer(customer, newPhone ?? "");
      if (!res.ok) return toast(res.error);
      toast(`${res.data.name} terdaftar sebagai pelanggan`);
      pickMember(res.data);
    });
  }

  const hasFav = products.some((p) => p.favorite);
  const tabs = [ALL, ...(hasFav ? [FAV] : []), ...categories];

  const list = useMemo(() => {
    const term = q.trim().toLowerCase();
    const hits = products.filter(
      (p) =>
        (cat === ALL || (cat === FAV ? p.favorite : p.category === cat)) &&
        (term.length < 3 || p.name.toLowerCase().includes(term) || p.sku.toLowerCase().includes(term)),
    );
    const byName = (a: KasirProduct, b: KasirProduct) => a.name.localeCompare(b.name, "id", { sensitivity: "base", numeric: true });
    if (sort === "za") return hits.sort((a, b) => byName(b, a));
    if (sort === "laris") return hits.sort((a, b) => b.sold - a.sold || byName(a, b));
    return hits.sort(byName);
  }, [products, cat, q, sort]);

  const count = cartCount(cart);
  const racik = needsRacikan(cart) && (kuahOptions.length > 0 || rasaOptions.length > 0 || levelOptions.length > 0);
  const levelValue = level === LEVEL_CUSTOM ? levelLain.trim() : level;
  // Level 4 ke atas otomatis menambah Level++ (Level 5 = 2x, dst). Dihitung ulang di server saat simpan/bayar.
  const extraQty = racik && levelExtra ? levelExtraQty(levelValue) : 0;
  const extraLine = levelExtra && extraQty > 0 ? { ...levelExtra, qty: extraQty } : null;
  const fullCart = extraLine ? [...cart, extraLine] : cart;
  const subtotal = cartTotal(fullCart);

  // Promo dihitung ulang tiap keranjang berubah, dan dicek lagi di server saat simpan/bayar.
  const bonusById = useMemo(() => new Map(bonusProducts.map((b) => [b.productId, b])), [bonusProducts]);
  const promoLines = fullCart.map((l) => ({ productId: l.productId, price: l.price, qty: l.qty }));
  const applied = (() => {
    if (!fullCart.length || promoPick === "none") return null;
    if (promoPick) {
      const promo = promos.find((p) => p.id === promoPick);
      const result = promo && evaluatePromo(promo, promoLines, outletId);
      return promo && result?.ok ? { promo, result } : null;
    }
    return bestAutoPromo(promos, promoLines, outletId, (id) => bonusById.get(id)?.price ?? 0);
  })();
  const discount = applied ? Math.min(applied.result.discount, subtotal) : 0;
  const bonusInfo = applied?.promo.bonusProductId ? bonusById.get(applied.promo.bonusProductId) : undefined;
  const bonusLine = bonusInfo && applied && applied.result.bonusQty > 0 ? { ...bonusInfo, price: 0, qty: applied.result.bonusQty, note: BONUS_NOTE } : null;
  const total = subtotal - discount;

  function clear() {
    // Order tersimpan yang dibuka lalu dikosongkan: lepas kuncinya agar bisa dibuka tablet lain.
    if (sale) void releaseHeldOrder(sale.id).catch(() => {});
    setCart([]);
    setCustomer("");
    setMember(null);
    setNewPhone(null);
    setNote("");
    setExtraKencur(false);
    setSameCall(null);
    setSale(null);
    setOrderType(ORDER_TYPES[0]);
    setPromoPick(null);
  }

  function orderInput() {
    return {
      saleId: sale?.id ?? null,
      lines: cart.map((l) => ({ productId: l.productId, qty: l.qty, note: l.note ?? null })),
      orderType,
      customerName: customer,
      customerId: member?.id ?? null,
      kuah: racik ? kuah : null,
      rasa: racik ? rasa : null,
      level: racik ? levelValue : null,
      extraKencur: racik && extraKencur,
      note,
      promoId: applied?.promo.id ?? null,
      callOfId: sale ? null : (sameCall?.id ?? null),
    };
  }

  /** Cek sebelum simpan/bayar; mengembalikan pesan bila belum boleh lanjut. */
  function blocker() {
    if (!shiftOpen) return "Kasir belum dibuka. Buka Kasir dulu sebelum transaksi.";
    if (racik && level === LEVEL_CUSTOM && !levelLain.trim()) return "Tulis level pedas untuk pilihan Lain-lain";
    if (!customer.trim()) {
      setModal("pelanggan");
      return "Isi nama pembeli dulu";
    }
    return null;
  }

  function simpan() {
    const why = blocker();
    if (why) return toast(why);
    startBusy(async () => {
      const res = await holdOrder(orderInput());
      if (!res.ok) return toast(res.error);
      toast(`Order ${res.data.number} disimpan ke Daftar Order`);
      clear();
    });
  }

  function bayar(payments: PaymentEntry[]) {
    startBusy(async () => {
      const res = await checkout({ ...orderInput(), payments });
      if (!res.ok) return toast(res.error);
      setReceipt(res.data);
      setStage("struk");
    });
  }

  /** Nyalakan/matikan "nomor sama dengan order sebelumnya"; nama pembeli ikut diisi bila masih kosong. */
  function toggleSameCall() {
    if (sameCall) return setSameCall(null);
    startBusy(async () => {
      const last = await lastCallOrder();
      if (!last) return toast("Belum ada order hari ini");
      setSameCall(last);
      if (!customer.trim() && last.customerName) setCustomer(last.customerName);
    });
  }

  function loadHeld(o: HeldOrder) {
    if (cart.length && sale?.id !== o.id) return toast("Simpan atau hapus keranjang sekarang dulu");
    startBusy(async () => {
      const res = await claimHeldOrder(o.id);
      if (!res.ok) return toast(res.error);
      applyHeld(o);
    });
  }

  function applyHeld(o: HeldOrder) {
    setCart(o.lines);
    setOrderType(o.orderType);
    setCustomer(o.customerName ?? "");
    setMember(o.customer);
    setNote(o.note ?? "");
    setExtraKencur(o.extraKencur);
    // Promo manual yang dipilih sebelumnya ikut dibuka lagi; promo otomatis dihitung ulang.
    setPromoPick(o.promoId && promos.some((p) => p.id === o.promoId && p.activation === "MANUAL") ? o.promoId : null);
    if (o.kuah) setKuah(o.kuah);
    if (o.rasa) setRasa(o.rasa);
    if (o.level) {
      if (levelOptions.includes(o.level)) setLevel(o.level);
      else {
        setLevel(LEVEL_CUSTOM);
        setLevelLain(o.level);
      }
    }
    setSale({ id: o.id, number: o.number });
    setModal(null);
  }

  function removeHeld(o: HeldOrder) {
    startBusy(async () => {
      const res = await deleteHeldOrder(o.id);
      if (!res.ok) return toast(res.error);
      setHeld((h) => h?.filter((x) => x.id !== o.id) ?? null);
      if (sale?.id === o.id) clear();
      toast(`Order ${o.number} dibatalkan`);
    });
  }

  if (stage === "bayar") {
    return (
      <Pembayaran
        cart={bonusLine ? [...fullCart, bonusLine] : fullCart}
        total={total}
        discount={discount ? { amount: discount, name: applied?.promo.name ?? "" } : null}
        busy={busy}
        header={{ number: sale?.number ?? null, customer, orderType, kuah: racik ? kuah : null, rasa: racik ? rasa : null, level: racik ? levelValue : null, extraKencur: racik && extraKencur }}
        onBack={() => setStage("order")}
        onPay={bayar}
      />
    );
  }

  if (stage === "struk" && receipt) {
    return (
      <Struk
        receipt={receipt}
        logo={receiptLogo}
        onNew={() => {
          clear();
          setReceipt(null);
          setStage("order");
        }}
      />
    );
  }

  return (
    <div className="main">
      {!shiftOpen && (
        <div className="shiftgate" role="dialog" aria-modal="true" aria-labelledby="shiftgate-t">
          <div>
            <h2 id="shiftgate-t">Kasir belum dibuka</h2>
            <p>Isi modal awal di laci dulu supaya transaksi bisa dimulai dan tercatat di shift ini.</p>
            <Link className="btn primary" href="/shift">
              Buka Kasir
            </Link>
          </div>
        </div>
      )}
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
          <select className="sort" value={sort} onChange={(e) => chooseSort(e.target.value as SortKey)} aria-label="Urutkan produk">
            {(Object.keys(SORTS) as SortKey[]).map((k) => (
              <option key={k} value={k}>
                {SORTS[k]}
              </option>
            ))}
          </select>
          <button
            type="button"
            className={`refresh ${refreshing ? "spin" : ""}`}
            disabled={refreshing}
            onClick={() => startRefresh(() => router.refresh())}
            aria-label="Muat ulang produk"
            title="Muat ulang produk (harga, foto, produk baru dari Admin). Keranjang tidak hilang."
          >
            {/* Dua panah melingkar, gaya ikon "refresh" Font Awesome 4. */}
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M20 11a8 8 0 0 0-14.3-4.9" />
              <path d="M4 3v4.5h4.5" />
              <path d="M4 13a8 8 0 0 0 14.3 4.9" />
              <path d="M20 21v-4.5h-4.5" />
            </svg>
          </button>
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
          <button onClick={() => setModal("pelanggan")}>{customer ? (member ? `${customer} · ${num(member.points)} poin` : customer) : "+ Nama Pembeli"}</button>
        </div>
        <div className="ono">
          <span>{sale ? sale.number : "Order baru"}</span>
          {!sale && (
            <button type="button" className={`samecall${sameCall ? " on" : ""}`} onClick={toggleSameCall} disabled={busy}>
              {sameCall ? `✓ Nomor sama: No. ${sameCall.callNumber}${sameCall.customerName ? ` (${sameCall.customerName})` : ""}` : "Nomor sama dgn order sebelumnya"}
            </button>
          )}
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
              Rasa
              <select value={rasa} onChange={(e) => setRasa(e.target.value)}>
                {rasaOptions.map((k) => (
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
            <label className="chk">
              <input type="checkbox" checked={extraKencur} onChange={(e) => setExtraKencur(e.target.checked)} />
              Ekstra Kencur
            </label>
            {level === LEVEL_CUSTOM && (
              <label>
                Level lain
                <input value={levelLain} onChange={(e) => setLevelLain(e.target.value)} placeholder="Tulis level" maxLength={40} />
              </label>
            )}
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
              <div className="nm">
                {l.name}
                {noteFor === l.productId ? (
                  <input
                    className="lnote-in"
                    autoFocus
                    value={l.note ?? ""}
                    onChange={(e) => setCart((c) => setLineNote(c, l.productId, e.target.value))}
                    onBlur={() => setNoteFor(null)}
                    onKeyDown={(e) => e.key === "Enter" && setNoteFor(null)}
                    placeholder="Catatan produk, misal: tanpa sayur"
                    maxLength={100}
                    aria-label={`Catatan ${l.name}`}
                  />
                ) : (
                  <button type="button" className={`lnote ${l.note?.trim() ? "has" : ""}`} onClick={() => setNoteFor(l.productId)}>
                    {l.note?.trim() || "+ catatan"}
                  </button>
                )}
              </div>
              <div className="pr">{rp(l.price * l.qty)}</div>
            </div>
          ))}
          {extraLine && (
            <div className="it auto" title="Otomatis dari level pedas">
              <div className="qty">
                <span>{extraLine.qty}</span>
              </div>
              <div className="nm">
                {extraLine.name}
                <small>otomatis untuk {levelValue}</small>
              </div>
              <div className="pr">{rp(extraLine.price * extraLine.qty)}</div>
            </div>
          )}
          {bonusLine && (
            <div className="it auto" title="Bonus dari promo">
              <div className="qty">
                <span>{bonusLine.qty}</span>
              </div>
              <div className="nm">
                {bonusLine.name}
                <small>bonus {applied?.promo.name}</small>
              </div>
              <div className="pr">Gratis</div>
            </div>
          )}
          {cart.length === 0 && <div className="empty">Silakan masukkan pesanan dari pelanggan</div>}
        </div>
        {cart.length > 0 && (
          <div className="cnote">
            <textarea placeholder="Catatan untuk dapur (opsional), misal: tanpa sayur" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} aria-label="Catatan pesanan" rows={1} />
          </div>
        )}
        <div className="acts">
          <button style={{ color: "var(--red)" }} onClick={clear} disabled={!cart.length}>
            Hapus
          </button>
          <button onClick={simpan} disabled={!cart.length || busy}>
            Simpan
          </button>
          <button onClick={() => setModal("promo")} disabled={!cart.length} className={applied ? "on" : ""}>
            Promo{applied ? " ✓" : ""}
          </button>
        </div>
        {applied && (
          <div className="promo-row">
            <span>
              <b>{applied.promo.name}</b>
              <small>{promoPick ? "dipilih kasir" : "promo otomatis"}</small>
            </span>
            <span>{discount ? `-${rp(discount)}` : "Bonus"}</span>
          </div>
        )}
        <button
          className="pay"
          disabled={!count}
          onClick={() => {
            const why = blocker();
            if (why) return toast(why);
            setStage("bayar");
          }}
        >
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
              <h3>{modal === "jenis" ? "Jenis Order" : modal === "held" ? "Daftar Order" : modal === "promo" ? "Promo" : "Nama Pembeli"}</h3>
            </div>
            <div className="sb">
              {modal === "promo" && (
                <>
                  <button
                    className="lrow"
                    onClick={() => {
                      setPromoPick(null);
                      setModal(null);
                    }}
                  >
                    <span>
                      <b>Otomatis</b>
                      <small className="psub">Pakai promo otomatis terbaik yang berlaku</small>
                    </span>
                    <span>{promoPick === null ? "✓" : ""}</span>
                  </button>
                  {promos.map((p) => {
                    const r = evaluatePromo(p, promoLines, outletId);
                    return (
                      <button
                        key={p.id}
                        className={`lrow ${r.ok ? "" : "off"}`}
                        disabled={!r.ok}
                        onClick={() => {
                          setPromoPick(p.id);
                          setModal(null);
                        }}
                      >
                        <span>
                          <b>{p.name}</b>
                          <small className="psub">
                            {describePromo(p, p.bonusProductId ? bonusById.get(p.bonusProductId)?.name : null)}
                            {p.activation === "AUTO" ? " · otomatis" : ""}
                          </small>
                          {!r.ok && <small className="psub why">{r.reason}</small>}
                        </span>
                        <span>{r.ok ? (r.discount ? `-${rp(r.discount)}` : `+${r.bonusQty} bonus`) : ""}{promoPick === p.id ? " ✓" : ""}</span>
                      </button>
                    );
                  })}
                  <button
                    className="lrow"
                    onClick={() => {
                      setPromoPick("none");
                      setModal(null);
                    }}
                  >
                    <span>
                      <b>Tanpa promo</b>
                    </span>
                    <span>{promoPick === "none" ? "✓" : ""}</span>
                  </button>
                  {!promos.length && <div className="note">Belum ada promo aktif. Admin bisa membuatnya di menu Promo.</div>}
                </>
              )}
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
              {modal === "held" && held === null && <div className="empty">Memuat…</div>}
              {modal === "held" && held?.length === 0 && <div className="empty">Belum ada order tersimpan. Tekan Simpan di keranjang untuk menahan order.</div>}
              {modal === "held" &&
                held?.map((o) => (
                  <div key={o.id} className="lrow">
                    <span>
                      <b>{o.customerName || o.number}</b>
                      <small style={{ display: "block", color: "var(--mute)" }}>
                        {o.callNumber ? `No. ${o.callNumber}${o.callPart ? ` (ke-${o.callPart})` : ""} · ` : ""}
                        {o.number} · {o.orderType} · {o.lines.reduce((a, l) => a + l.qty, 0)} item · {rp(o.total)}
                      </small>
                      {o.lockedBy && <small className="locked">Sedang dibuka oleh {o.lockedBy}</small>}
                    </span>
                    <span className="held-acts">
                      <button className="del" onClick={() => removeHeld(o)} disabled={busy || !!o.lockedBy}>
                        Batalkan
                      </button>
                      <button className="open" onClick={() => loadHeld(o)} disabled={busy || !!o.lockedBy}>
                        Buka
                      </button>
                    </span>
                  </div>
                ))}
              {modal === "pelanggan" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (newPhone !== null) return registerMember();
                    setModal(null);
                  }}
                >
                  <input
                    className="field"
                    autoFocus
                    required
                    maxLength={40}
                    value={customer}
                    onChange={(e) => {
                      setCustomer(e.target.value);
                      if (member && e.target.value !== member.name) setMember(null);
                    }}
                    placeholder="Nama pembeli (wajib) atau nomor HP pelanggan"
                  />
                  {member ? (
                    <div className="lrow member">
                      <span>
                        <b>Pelanggan terdaftar</b>
                        <small>
                          {member.phone ?? "tanpa nomor HP"} · {num(member.points)} poin
                        </small>
                      </span>
                      <button type="button" className="chip" onClick={() => setMember(null)}>
                        Lepas
                      </button>
                    </div>
                  ) : (
                    hits.map((c) => (
                      <button type="button" key={c.id} className="lrow member" onClick={() => pickMember(c)}>
                        <span>
                          <b>{c.name}</b>
                          <small>{c.phone ?? "tanpa nomor HP"}</small>
                        </span>
                        <span className="pts">{num(c.points)} poin</span>
                      </button>
                    ))
                  )}
                  {/* Nama yang belum terdaftar di data pelanggan selalu dianggap pelanggan baru (Guest). */}
                  {!member && registered === false && (
                    <div className="cstatus new">
                      <b>Pelanggan baru</b>
                      <small>Nama ini belum terdaftar. Tanpa daftar, pembeli dicatat sebagai Guest dan datanya tidak disimpan.</small>
                    </div>
                  )}
                  {!member && newPhone !== null && (
                    <input className="field" inputMode="tel" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} placeholder="Nomor HP pelanggan baru, contoh 0812..." autoFocus />
                  )}
                  <button className="chip on" style={{ width: "100%" }} disabled={busy}>
                    {newPhone !== null && !member ? "Daftarkan & pilih" : "Simpan nama"}
                  </button>
                  {!member && newPhone === null && (
                    <button type="button" className="chip" style={{ width: "100%", marginTop: 8 }} onClick={() => setNewPhone("")}>
                      + Daftarkan sebagai pelanggan (dapat poin)
                    </button>
                  )}
                  <div className="note">Ketik nama atau nomor HP untuk mencari pelanggan terdaftar. Bila tidak dipilih, nama hanya untuk memanggil pembeli.</div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
