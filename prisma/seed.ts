/**
 * Mengisi database dengan data awal dari ekspor aplikasi kasir lama:
 * outlet, akun owner & kasir, kategori, produk, serta pilihan kuah & level pedas.
 * Aman dijalankan ulang: data dicocokkan berdasarkan nama/SKU.
 * Bila database sudah berisi akun, seed dilewati supaya data toko yang sudah
 * diubah tidak tersentuh saat deploy ulang. Set SEED_FORCE=1 untuk tetap menjalankan.
 */
import { PrismaClient, OptionType, Role } from "@prisma/client";
import bcrypt from "bcryptjs";
import fs from "fs";
import path from "path";
import { parseCsv } from "../src/lib/csv";
import { KUAH_OPTIONS, LEVEL_EXTRA_NAME, LEVEL_EXTRA_SKU, LEVEL_OPTIONS, RASA_OPTIONS } from "../src/lib/racikan";

const db = new PrismaClient();
const dataDir = path.join(__dirname, "data");
const read = (f: string) => parseCsv(fs.readFileSync(path.join(dataDir, f), "utf8"));

// Kategori yang dipakai produk tetapi tidak tampil di menu aplikasi lama.
const HIDDEN_EXTRA = ["Paket Hemat", "Menu Paket Online"];
const FALLBACK_CATEGORY = "Lainnya";
// Kategori yang dicetak di bagian sendiri pada struk.
const RECEIPT_SECTIONS = ["Minuman", "Dessert", "Snack"];

const yes = (v: string) => v.trim().toUpperCase() === "Y";
const int = (v: string) => (v && /^\d+$/.test(v) ? Number(v) : null);

async function main() {
  if (!process.env.SEED_FORCE && (await db.user.count()) > 0) {
    console.log("Database sudah berisi data, seed dilewati (set SEED_FORCE=1 untuk menjalankan ulang).");
    return;
  }
  const outlet =
    (await db.outlet.findFirst({ where: { name: "Jagoan Gogorante" } })) ??
    (await db.outlet.create({ data: { name: "Jagoan Gogorante", code: "GG", brand: "Seblak Jagoan", tagline: "Jagonya Seblak Prasmanan" } }));

  const users: [string, Role, string, string][] = [
    ["Owner", Role.OWNER, process.env.SEED_OWNER_PIN || "123456", "OW"],
    ["Kasir 1", Role.KASIR, process.env.SEED_KASIR_PIN || "111111", "K1"],
  ];
  for (const [name, role, pin, code] of users) {
    const exists = await db.user.findFirst({ where: { outletId: outlet.id, name } });
    if (!exists) await db.user.create({ data: { name, role, code, outletId: outlet.id, pinHash: await bcrypt.hash(pin, 10) } });
  }

  const categories = read("kategori.csv");
  for (const c of categories) {
    await db.category.upsert({
      where: { name: c.nama_kategori },
      update: {},
      create: {
        name: c.nama_kategori,
        sortOrder: Number(c.urutan) || 0,
        department: c.departemen || null,
        visible: c.status === "Tampil di Menu",
        receiptSection: RECEIPT_SECTIONS.includes(c.nama_kategori),
      },
    });
  }
  const maxOrder = Math.max(0, ...categories.map((c) => Number(c.urutan) || 0));
  for (const [k, name] of HIDDEN_EXTRA.entries()) {
    await db.category.upsert({ where: { name }, update: {}, create: { name, sortOrder: maxOrder + 1 + k, visible: false } });
  }
  await db.category.upsert({ where: { name: FALLBACK_CATEGORY }, update: {}, create: { name: FALLBACK_CATEGORY, sortOrder: maxOrder + 10, visible: true } });

  const catId = new Map((await db.category.findMany()).map((c) => [c.name, c.id]));
  let products = 0;
  const seenSku = new Map<string, number>();
  for (const p of read("produk.csv")) {
    const category = p.kategori.trim();
    // Kuah & level pedas tanpa harga adalah pilihan racikan (dibuat di bawah), bukan produk.
    if (category === "Level Pedas" || (category === "Kuah" && !p.harga_jual && p.nama_produk !== "+KENCUR")) continue;
    const categoryId = catId.get(category) ?? catId.get(FALLBACK_CATEGORY)!;
    // Beberapa produk di ekspor lama memakai SKU yang sama; beri akhiran agar tetap unik.
    const n = (seenSku.get(p.sku) ?? 0) + 1;
    seenSku.set(p.sku, n);
    const sku = n === 1 ? p.sku : `${p.sku}-${n}`;
    await db.product.upsert({
      where: { sku },
      update: {},
      create: {
        name: p.nama_produk,
        sku,
        categoryId,
        price: int(p.harga_jual) ?? 0,
        cost: int(p.harga_modal),
        unit: p.satuan || "pcs",
        description: p.deskripsi || null,
        favorite: yes(p.favorit),
        visible: yes(p.tampil_di_menu),
        trackStock: yes(p.monitor_stok),
        minStock: int(p.stok_minimum),
        allowPriceEdit: yes(p.kasir_ubah_harga),
      },
    });
    products++;
  }
  // Level++ dipakai Kasir untuk biaya level pedas di atas Level 3; tidak tampil di menu.
  await db.product.upsert({
    where: { sku: LEVEL_EXTRA_SKU },
    update: {},
    create: {
      name: LEVEL_EXTRA_NAME,
      sku: LEVEL_EXTRA_SKU,
      categoryId: catId.get("Charge") ?? catId.get(FALLBACK_CATEGORY)!,
      price: 1000,
      description: "Otomatis untuk level pedas di atas Level 3: Level 4 = 1x, Level 5 = 2x, dst.",
      visible: false,
    },
  });
  let options = 0;
  const racikan: [OptionType, string[]][] = [
    [OptionType.KUAH, KUAH_OPTIONS],
    [OptionType.RASA, RASA_OPTIONS],
    [OptionType.LEVEL, LEVEL_OPTIONS],
  ];
  for (const [type, names] of racikan) {
    for (const [sortOrder, name] of names.entries()) {
      await db.orderOption.upsert({ where: { type_name: { type, name } }, update: {}, create: { type, name, sortOrder } });
      options++;
    }
  }

  console.log(`Seed selesai: outlet "${outlet.name}", ${products} produk, ${options} pilihan racikan.`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
