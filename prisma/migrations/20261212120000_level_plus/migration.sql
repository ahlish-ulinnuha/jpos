-- Produk Level++ (Rp 1.000 per level di atas Level 3), ditambahkan otomatis oleh Kasir.
-- Disembunyikan dari menu; harga bisa diubah Owner di halaman Produk.
INSERT INTO "Product" ("id", "name", "sku", "categoryId", "price", "unit", "description", "visible", "updatedAt")
SELECT gen_random_uuid()::text, 'Level++', 'LP4', c."id", 1000, 'pcs',
       'Otomatis untuk level pedas di atas Level 3: Level 4 = 1x, Level 5 = 2x, dst.', false, CURRENT_TIMESTAMP
FROM "Category" c
WHERE c."name" = 'Charge'
ON CONFLICT ("sku") DO NOTHING;
