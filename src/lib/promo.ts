/** Aturan promo yang dipakai di kasir (tablet) dan dihitung ulang di server saat bayar. */
export type PromoRule = {
  id: string;
  name: string;
  description: string | null;
  activation: "AUTO" | "MANUAL";
  outletIds: string[];
  startDate: string;
  endDate: string | null;
  startTime: string;
  endTime: string;
  days: number[];
  kind: PromoKind;
  value: number;
  maxDiscount: number | null;
  multiple: boolean;
  basis: "MIN_PURCHASE" | "MIN_QTY";
  minValue: number;
  productIds: string[];
  mode: "ANY" | "ALL";
  bonusProductId: string | null;
  bonusQty: number;
};

export type PromoKind = "PERCENT" | "AMOUNT" | "BONUS" | "PRICE";

export const PROMO_KINDS: { value: PromoKind; label: string }[] = [
  { value: "PERCENT", label: "Potongan (%)" },
  { value: "AMOUNT", label: "Potongan (Rp)" },
  { value: "BONUS", label: "Bonus Produk" },
  { value: "PRICE", label: "Harga Coret" },
];

export const DAY_NAMES = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"];

export type PromoLine = { productId: string; price: number; qty: number };

export type PromoResult =
  | { ok: true; discount: number; bonusQty: number; times: number }
  | { ok: false; reason: string };

const TZ = "Asia/Jakarta";

/** Tanggal (YYYY-MM-DD), jam (HH:MM) dan hari (1 = Senin ... 7 = Minggu) di Jakarta. */
export function jakartaNow(now = new Date()) {
  const date = now.toLocaleDateString("en-CA", { timeZone: TZ });
  const time = now.toLocaleTimeString("en-GB", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
  const day = ((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
  return { date, time, day };
}

/** Apakah promo sedang berlaku di outlet ini pada waktu `now` (tanpa melihat isi keranjang). */
export function promoInTime(p: PromoRule, outletId: string, now = new Date()): string | null {
  const { date, time, day } = jakartaNow(now);
  if (p.outletIds.length && !p.outletIds.includes(outletId)) return "Tidak berlaku di outlet ini";
  if (date < p.startDate) return `Mulai ${p.startDate}`;
  if (p.endDate && date > p.endDate) return "Sudah berakhir";
  if (!p.days.includes(day)) return `Tidak berlaku hari ${DAY_NAMES[day - 1]}`;
  if (time < p.startTime || time > p.endTime) return `Berlaku jam ${p.startTime}–${p.endTime}`;
  return null;
}

const rpText = (n: number) => `Rp ${n.toLocaleString("id-ID")}`;

/** Hitung potongan/bonus promo untuk isi keranjang. Bonus produk tidak dihitung sebagai syarat. */
export function evaluatePromo(p: PromoRule, lines: PromoLine[], outletId: string, now = new Date()): PromoResult {
  const off = promoInTime(p, outletId, now);
  if (off) return { ok: false, reason: off };
  const all = p.productIds.length === 0;
  const hits = lines.filter((l) => l.qty > 0 && (all || p.productIds.includes(l.productId)));
  if (!hits.length) return { ok: false, reason: "Produk promo belum ada di keranjang" };
  const qtyOf = (id: string) => hits.filter((l) => l.productId === id).reduce((a, l) => a + l.qty, 0);
  // Bundling: semua produk promo wajib ada; jumlah paket = qty terkecil di antara produk promo.
  if (p.mode === "ALL" && !all && p.productIds.some((id) => qtyOf(id) === 0)) return { ok: false, reason: "Semua produk paket harus dibeli" };
  const amount = hits.reduce((a, l) => a + l.price * l.qty, 0);
  const qty = p.mode === "ALL" && !all ? Math.min(...p.productIds.map(qtyOf)) : hits.reduce((a, l) => a + l.qty, 0);
  const min = Math.max(p.basis === "MIN_QTY" ? 1 : 0, p.minValue);
  const base = p.basis === "MIN_PURCHASE" ? amount : qty;
  if (base < min) return { ok: false, reason: p.basis === "MIN_PURCHASE" ? `Minimal pembelian ${rpText(min)}` : `Minimal ${min} produk promo` };
  const times = p.multiple && min > 0 ? Math.floor(base / min) : 1;

  let discount = 0;
  let bonusQty = 0;
  if (p.kind === "PERCENT") {
    discount = Math.round((amount * Math.min(100, Math.max(0, p.value))) / 100);
    if (p.maxDiscount) discount = Math.min(discount, p.maxDiscount);
  } else if (p.kind === "AMOUNT") {
    discount = p.value * times;
  } else if (p.kind === "PRICE") {
    discount = hits.reduce((a, l) => a + Math.max(0, l.price - p.value) * l.qty, 0);
  } else {
    if (!p.bonusProductId) return { ok: false, reason: "Bonus produk belum diatur" };
    bonusQty = Math.max(1, p.bonusQty) * times;
  }
  discount = Math.min(Math.max(0, discount), amount);
  if (p.kind !== "BONUS" && discount <= 0) return { ok: false, reason: "Tidak ada potongan" };
  return { ok: true, discount, bonusQty, times };
}

/** Promo otomatis terbaik (potongan terbesar) yang berlaku untuk keranjang, atau null. */
export function bestAutoPromo(promos: PromoRule[], lines: PromoLine[], outletId: string, bonusPrice: (id: string) => number, now = new Date()) {
  let best: { promo: PromoRule; result: Extract<PromoResult, { ok: true }>; worth: number } | null = null;
  for (const p of promos) {
    if (p.activation !== "AUTO") continue;
    const r = evaluatePromo(p, lines, outletId, now);
    if (!r.ok) continue;
    const worth = r.discount + (p.bonusProductId ? bonusPrice(p.bonusProductId) * r.bonusQty : 0);
    if (!best || worth > best.worth) best = { promo: p, result: r, worth };
  }
  return best;
}

/** Ringkasan singkat aturan promo, untuk daftar promo dan pilihan di kasir. */
export function describePromo(p: Pick<PromoRule, "kind" | "value" | "maxDiscount" | "basis" | "minValue" | "multiple" | "bonusQty">, bonusName?: string | null): string {
  const what =
    p.kind === "PERCENT"
      ? `Potongan ${p.value}%${p.maxDiscount ? ` maks ${rpText(p.maxDiscount)}` : ""}`
      : p.kind === "AMOUNT"
        ? `Potongan ${rpText(p.value)}`
        : p.kind === "PRICE"
          ? `Harga coret ${rpText(p.value)}`
          : `Bonus ${p.bonusQty}x ${bonusName ?? "produk"}`;
  const cond = p.basis === "MIN_PURCHASE" ? (p.minValue > 0 ? `min. belanja ${rpText(p.minValue)}` : "") : p.minValue > 1 ? `min. ${p.minValue} produk` : "";
  return [what, cond, p.multiple ? "berlaku kelipatan" : ""].filter(Boolean).join(" · ");
}

/** Baris Promo dari database menjadi aturan promo. */
export function toPromoRule(p: Omit<PromoRule, "activation" | "kind" | "basis" | "mode"> & { activation: string; kind: string; basis: string; mode: string }): PromoRule {
  return {
    id: p.id,
    name: p.name,
    description: p.description,
    activation: p.activation === "MANUAL" ? "MANUAL" : "AUTO",
    outletIds: p.outletIds,
    startDate: p.startDate,
    endDate: p.endDate,
    startTime: p.startTime,
    endTime: p.endTime,
    days: p.days,
    kind: (["PERCENT", "AMOUNT", "BONUS", "PRICE"].includes(p.kind) ? p.kind : "AMOUNT") as PromoKind,
    value: p.value,
    maxDiscount: p.maxDiscount,
    multiple: p.multiple,
    basis: p.basis === "MIN_PURCHASE" ? "MIN_PURCHASE" : "MIN_QTY",
    minValue: p.minValue,
    productIds: p.productIds,
    mode: p.mode === "ALL" ? "ALL" : "ANY",
    bonusProductId: p.bonusProductId,
    bonusQty: p.bonusQty,
  };
}

/** Catatan item bonus promo (seharga Rp 0) di keranjang, struk, dan data penjualan. */
export const BONUS_NOTE = "Bonus promo";
