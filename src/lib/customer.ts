/** Data pelanggan: nomor HP, kode pelanggan baru, poin, dan baca file ekspor majoo. */

export type CustomerRow = {
  code: string;
  name: string;
  phone: string | null;
  gender: string | null;
  email: string | null;
  address: string | null;
  points: number;
};

/** Nomor HP jadi format 08...: buang spasi/tanda, ubah +62/62 di depan menjadi 0. Kosong bila tidak masuk akal. */
export function normPhone(v: unknown): string | null {
  let d = String(v ?? "").replace(/\D/g, "");
  if (d.startsWith("62")) d = "0" + d.slice(2);
  else if (d.startsWith("8")) d = "0" + d;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

/** Kode pelanggan baru gaya majoo: JP + yymmdd + 4 huruf/angka acak, contoh JP261214K7QZ. */
export function newCustomerCode(date = new Date(), rand = Math.random): string {
  const ymd = date.toISOString().slice(2, 10).replace(/-/g, "");
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const tail = Array.from({ length: 4 }, () => chars[Math.floor(rand() * chars.length)]).join("");
  return `JP${ymd}${tail}`;
}

/** Poin dari satu transaksi: setiap kelipatan Rp `every` dapat 1 poin; 0 berarti poin mati. */
export function pointsFor(total: number, every: number): number {
  return every > 0 && total > 0 ? Math.floor(total / every) : 0;
}

export type PointTier = { min: number; points: number };

/** Rapikan tabel tingkat: buang baris kosong, urutkan dari minimal belanja terkecil, satu baris per minimal. */
export function cleanTiers(v: unknown): PointTier[] {
  if (!Array.isArray(v)) return [];
  const rows = v
    .map((t) => ({ min: Math.floor(Number((t as PointTier)?.min)), points: Math.floor(Number((t as PointTier)?.points)) }))
    .filter((t) => t.min > 0 && t.points > 0 && t.min <= 100_000_000 && t.points <= 100_000)
    .sort((a, b) => a.min - b.min);
  return rows.filter((t, i) => i === rows.length - 1 || rows[i + 1].min !== t.min);
}

/** Poin satu transaksi sesuai aturan outlet: kelipatan, atau tingkat tertinggi yang tercapai. */
export function pointsByRule(total: number, rule: { pointMode: string; pointEvery: number; pointTiers: unknown }): number {
  if (rule.pointMode !== "TIER") return pointsFor(total, rule.pointEvery);
  let points = 0;
  for (const t of cleanTiers(rule.pointTiers)) if (total >= t.min) points = t.points;
  return points;
}

const clean = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s && s !== "-" ? s : null;
};

const HEADERS: Record<keyof CustomerRow, string[]> = {
  code: ["kode pelanggan"],
  name: ["nama pelanggan", "nama"],
  phone: ["no telepon", "no. telepon", "no hp", "nomor hp", "telepon"],
  gender: ["jenis kelamin"],
  email: ["email"],
  address: ["alamat"],
  points: ["jumlah poin reward", "poin"],
};

/**
 * Baca baris tabel ekspor "Data Pelanggan" majoo (judul di atas, lalu baris kepala "Kode Pelanggan, Nama
 * Pelanggan, ..."). Baris tanpa kode atau nama dilewati, kode ganda hanya diambil yang pertama, dan nomor HP
 * yang dipakai dua pelanggan hanya disimpan di pelanggan pertama.
 */
export function parseCustomerRows(rows: string[][]): { rows: CustomerRow[]; skipped: number } | { error: string } {
  const headerAt = rows.findIndex((r) => r.some((c) => String(c).trim().toLowerCase() === "kode pelanggan"));
  if (headerAt < 0) return { error: 'Kolom "Kode Pelanggan" tidak ditemukan. Pakai file ekspor Data Pelanggan dari majoo.' };
  const head = rows[headerAt].map((c) => String(c).trim().toLowerCase());
  const col = Object.fromEntries(
    Object.entries(HEADERS).map(([k, names]) => [k, head.findIndex((h) => names.includes(h))]),
  ) as Record<keyof CustomerRow, number>;
  if (col.name < 0) return { error: 'Kolom "Nama Pelanggan" tidak ditemukan' };

  const out: CustomerRow[] = [];
  const codes = new Set<string>();
  const phones = new Set<string>();
  let skipped = 0;
  for (const r of rows.slice(headerAt + 1)) {
    const get = (k: keyof CustomerRow) => (col[k] >= 0 ? r[col[k]] : "");
    const code = clean(get("code"))?.toUpperCase().slice(0, 30);
    const name = clean(get("name"))?.slice(0, 60);
    if (!code || !name || codes.has(code)) {
      if (code || name) skipped++;
      continue;
    }
    codes.add(code);
    let phone = normPhone(get("phone"));
    if (phone && phones.has(phone)) phone = null;
    if (phone) phones.add(phone);
    const g = clean(get("gender"))?.toUpperCase();
    const pts = Math.floor(Number(String(get("points") ?? "").replace(/[^\d.-]/g, "")));
    out.push({
      code,
      name,
      phone,
      gender: g === "L" || g === "P" ? g : null,
      email: clean(get("email"))?.slice(0, 120) ?? null,
      address: clean(get("address"))?.slice(0, 200) ?? null,
      points: Number.isFinite(pts) && pts > 0 ? Math.min(pts, 10_000_000) : 0,
    });
  }
  return { rows: out, skipped };
}
