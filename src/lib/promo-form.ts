import { isDateString } from "./dates";
import type { PromoKind } from "./promo";

const KINDS: PromoKind[] = ["PERCENT", "AMOUNT", "BONUS", "PRICE"];
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

const int = (v: FormDataEntryValue | null) => {
  const n = Number(String(v ?? "").replace(/\D/g, ""));
  return Number.isFinite(n) ? Math.min(n, 1_000_000_000) : 0;
};
const list = (f: FormData, k: string) => [...new Set(f.getAll(k).map(String).filter(Boolean))];

export type PromoInput = {
  name: string;
  description: string | null;
  active: boolean;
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

/** Data form Promo per Produk. */
export function parsePromoForm(f: FormData): { ok: true; data: PromoInput } | { ok: false; error: string } {
  const name = String(f.get("name") ?? "").trim().slice(0, 45);
  const kind = String(f.get("kind")) as PromoKind;
  const startDate = String(f.get("startDate") ?? "");
  const endDate = String(f.get("endDate") ?? "") || null;
  const startTime = String(f.get("startTime") ?? "00:00") || "00:00";
  const endTime = String(f.get("endTime") ?? "23:59") || "23:59";
  const days = list(f, "days").map(Number).filter((d) => d >= 1 && d <= 7).sort();
  const basis = f.get("basis") === "MIN_PURCHASE" ? "MIN_PURCHASE" : "MIN_QTY";
  const productIds = list(f, "productIds");
  const value = int(f.get("value"));
  const minValue = int(f.get("minValue"));
  const bonusProductId = kind === "BONUS" ? String(f.get("bonusProductId") ?? "") || null : null;
  if (!name) return { ok: false, error: "Isi nama promo" };
  if (!KINDS.includes(kind)) return { ok: false, error: "Pilih jenis potongan" };
  if (!isDateString(startDate)) return { ok: false, error: "Isi tanggal mulai" };
  if (endDate && (!isDateString(endDate) || endDate < startDate)) return { ok: false, error: "Tanggal berakhir harus setelah tanggal mulai" };
  if (!TIME_RE.test(startTime) || !TIME_RE.test(endTime) || endTime < startTime) return { ok: false, error: "Jam selesai harus setelah jam mulai" };
  if (!days.length) return { ok: false, error: "Pilih minimal satu hari" };
  if (!productIds.length) return { ok: false, error: "Pilih minimal satu produk promo" };
  if (kind === "PERCENT" && (value < 1 || value > 100)) return { ok: false, error: "Potongan persen harus 1 sampai 100" };
  if ((kind === "AMOUNT" || kind === "PRICE") && value < 1) return { ok: false, error: kind === "PRICE" ? "Isi harga coret" : "Isi besaran potongan" };
  if (kind === "BONUS" && !bonusProductId) return { ok: false, error: "Pilih produk bonus" };
  if (basis === "MIN_QTY" && minValue < 1) return { ok: false, error: "Minimal kuantitas paling sedikit 1" };
  return {
    ok: true,
    data: {
      name,
      description: String(f.get("description") ?? "").trim().slice(0, 300) || null,
      active: f.get("active") === "on",
      activation: f.get("activation") === "MANUAL" ? "MANUAL" : "AUTO",
      outletIds: list(f, "outletIds"),
      startDate,
      endDate,
      startTime,
      endTime,
      days,
      kind,
      value: kind === "BONUS" ? 0 : value,
      maxDiscount: kind === "PERCENT" ? int(f.get("maxDiscount")) || null : null,
      multiple: kind !== "PERCENT" && kind !== "PRICE" && f.get("multiple") === "on",
      basis,
      minValue,
      productIds,
      mode: f.get("mode") === "ALL" ? "ALL" : "ANY",
      bonusProductId,
      bonusQty: kind === "BONUS" ? Math.max(1, Math.min(int(f.get("bonusQty")), 99)) : 1,
    },
  };
}
