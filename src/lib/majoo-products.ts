/** Baca file ekspor "Daftar Produk" majoo dan bandingkan dengan produk di JPOS. */

export type MajooProduct = {
  /** Urutan baris di file, dipakai sebagai kunci saat memilih produk yang mau ditambahkan. */
  row: number;
  name: string;
  sku: string | null;
  category: string | null;
  price: number;
  cost: number | null;
  unit: string | null;
  visible: boolean | null;
};

export type JposProduct = { id: string; name: string; sku: string; category: string; price: number; cost: number | null };

export type DiffField = "price" | "name" | "category" | "cost";

export type Compared = {
  /** Produk yang ada di dua-duanya tapi datanya beda. */
  changed: { majoo: MajooProduct; jpos: JposProduct; by: "sku" | "name"; diff: DiffField[] }[];
  same: number;
  onlyMajoo: MajooProduct[];
  onlyJpos: JposProduct[];
};

const clean = (v: unknown) => {
  const s = String(v ?? "").trim();
  return s && s !== "-" ? s : null;
};

/** "5000", "5.000", "Rp 5.000", "5000.0" jadi angka; kosong atau "-" jadi null. */
export function moneyCell(v: unknown): number | null {
  const s = clean(v);
  if (!s) return null;
  const n = /^\d+([.,]0{1,2})?$/.test(s) ? Number(s.replace(/[.,]0{1,2}$/, "")) : Number(s.replace(/[^\d]/g, ""));
  return Number.isFinite(n) && s.match(/\d/) ? Math.round(n) : null;
}

const HEADERS = {
  name: ["nama produk", "nama_produk"],
  variant1: ["pilihan varian 1"],
  variant2: ["pilihan varian 2"],
  category: ["kategori"],
  price: ["harga jual satuan #1", "harga jual", "harga_jual"],
  sku: ["sku satuan #1", "sku"],
  cost: ["harga modal #1", "harga modal", "harga_modal"],
  unit: ["satuan #1", "satuan"],
  visible: ["tampilkan di menu (y/t)", "tampil_di_menu"],
} as const;

/**
 * Baris tabel ekspor majoo: judul dan nama outlet di atas, lalu baris kepala "Outlet/Grup Outlet, Nama Produk,
 * ...". Produk bervarian diberi nama "Produk - Varian". Baris tanpa nama dilewati.
 */
export function parseMajooProducts(rows: string[][]): { rows: MajooProduct[]; skipped: number } | { error: string } {
  const headerAt = rows.findIndex((r) => r.some((c) => HEADERS.name.includes(String(c).trim().toLowerCase() as never)));
  if (headerAt < 0) return { error: 'Kolom "Nama Produk" tidak ditemukan. Pakai file Ekspor Daftar Produk dari majoo.' };
  const head = rows[headerAt].map((c) => String(c).trim().toLowerCase());
  const col = Object.fromEntries(Object.entries(HEADERS).map(([k, names]) => [k, head.findIndex((h) => (names as readonly string[]).includes(h))])) as Record<
    keyof typeof HEADERS,
    number
  >;
  if (col.price < 0) return { error: 'Kolom "Harga Jual Satuan #1" tidak ditemukan. Pakai file Ekspor Daftar Produk dari majoo.' };
  const cell = (r: string[], i: number) => (i >= 0 ? clean(r[i]) : null);
  const out: MajooProduct[] = [];
  let skipped = 0;
  rows.slice(headerAt + 1).forEach((r, i) => {
    const base = cell(r, col.name);
    if (!base) return void (r.some((c) => clean(c)) && skipped++);
    const variants = [cell(r, col.variant1), cell(r, col.variant2)].filter(Boolean);
    const sku = cell(r, col.sku);
    const vis = cell(r, col.visible)?.toUpperCase();
    out.push({
      row: headerAt + 1 + i,
      name: [base, ...variants].join(" - ").replace(/\s+/g, " "),
      sku,
      category: cell(r, col.category),
      price: moneyCell(col.price >= 0 ? r[col.price] : null) ?? 0,
      cost: moneyCell(col.cost >= 0 ? r[col.cost] : null),
      unit: cell(r, col.unit),
      visible: vis === "Y" ? true : vis === "T" ? false : null,
    });
  });
  return { rows: out, skipped };
}

const key = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** Cocokkan dari SKU dulu, lalu dari nama (bila nama itu hanya ada satu di JPOS). */
export function compareProducts(majoo: MajooProduct[], jpos: JposProduct[]): Compared {
  const exactSku = new Map(jpos.map((p) => [p.sku.trim(), p]));
  const bySku = new Map<string, JposProduct>();
  for (const p of jpos) if (!bySku.has(key(p.sku))) bySku.set(key(p.sku), p);
  const byName = new Map<string, JposProduct | null>();
  for (const p of jpos) byName.set(key(p.name), byName.has(key(p.name)) ? null : p);
  const used = new Set<string>();
  const res: Compared = { changed: [], same: 0, onlyMajoo: [], onlyJpos: [] };
  const pending: MajooProduct[] = [];
  // SKU dulu untuk semua baris, supaya pencocokan nama tidak "mengambil" produk milik SKU lain. SKU persis
  // (huruf besar/kecil sama) didahulukan, karena majoo bisa punya "Fr" dan "FR" sebagai dua produk berbeda.
  // SKU yang dipakai dua produk di majoo: baris kedua dicocokkan dari nama.
  const matchOf = new Map<MajooProduct, { p: JposProduct; by: "sku" | "name" }>();
  const take = (m: MajooProduct, p: JposProduct | undefined, by: "sku" | "name") => {
    if (!p || used.has(p.id)) return false;
    used.add(p.id);
    matchOf.set(m, { p, by });
    return true;
  };
  const loose: MajooProduct[] = [];
  for (const m of majoo) if (!(m.sku && take(m, exactSku.get(m.sku), "sku"))) loose.push(m);
  for (const m of loose) if (!(m.sku && take(m, bySku.get(key(m.sku)), "sku"))) pending.push(m);
  for (const m of pending) take(m, byName.get(key(m.name)) ?? undefined, "name");
  for (const m of majoo) {
    const hit = matchOf.get(m);
    if (!hit) {
      res.onlyMajoo.push(m);
      continue;
    }
    const { p, by } = hit;
    const diff: DiffField[] = [];
    if (m.price !== p.price) diff.push("price");
    if (key(m.name) !== key(p.name)) diff.push("name");
    if (m.category && key(m.category) !== key(p.category)) diff.push("category");
    if (m.cost !== null && m.cost !== p.cost) diff.push("cost");
    if (diff.length) res.changed.push({ majoo: m, jpos: p, by, diff });
    else res.same++;
  }
  res.onlyJpos = jpos.filter((p) => !used.has(p.id));
  return res;
}
