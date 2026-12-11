-- Ganti pilihan racikan dengan daftar baru dari owner (Kuah, Rasa, Level).
-- Pilihan lama dinonaktifkan, bukan dihapus, supaya riwayat order tetap utuh.
UPDATE "OrderOption" SET "active" = false;

INSERT INTO "OrderOption" ("id", "type", "name", "sortOrder", "active") VALUES
  (gen_random_uuid()::text, 'KUAH', 'Kuah Sedang', 0, true),
  (gen_random_uuid()::text, 'KUAH', 'Kuah Nyemek', 1, true),
  (gen_random_uuid()::text, 'KUAH', 'Kuah Banyak', 2, true),
  (gen_random_uuid()::text, 'KUAH', 'Kuah Dikit', 3, true),
  (gen_random_uuid()::text, 'RASA', 'Original', 0, true),
  (gen_random_uuid()::text, 'RASA', 'Gurih', 1, true),
  (gen_random_uuid()::text, 'RASA', 'Pedas Asin', 2, true),
  (gen_random_uuid()::text, 'RASA', 'Pedas Manis', 3, true),
  (gen_random_uuid()::text, 'RASA', 'Gurih Manis', 4, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 1', 0, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 2', 1, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 3', 2, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 4', 3, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 5', 4, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 6', 5, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 7', 6, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 8', 7, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 9', 8, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 10', 9, true),
  (gen_random_uuid()::text, 'LEVEL', 'Seperempat', 10, true),
  (gen_random_uuid()::text, 'LEVEL', 'Setengah', 11, true),
  (gen_random_uuid()::text, 'LEVEL', 'Lain-lain', 12, true)
ON CONFLICT ("type", "name") DO UPDATE SET "sortOrder" = EXCLUDED."sortOrder", "active" = true;
