-- Nama kuah disingkat ("K. Nyemek") dan level pecahan jadi angka ("Level 0.25") supaya racikan muat satu baris struk.
-- Pilihan lama dinonaktifkan, bukan dihapus. Rasa tidak berubah.
UPDATE "OrderOption" SET "active" = false WHERE "type" IN ('KUAH', 'LEVEL');

INSERT INTO "OrderOption" ("id", "type", "name", "sortOrder", "active") VALUES
  (gen_random_uuid()::text, 'KUAH', 'K. Sedang', 0, true),
  (gen_random_uuid()::text, 'KUAH', 'K. Nyemek', 1, true),
  (gen_random_uuid()::text, 'KUAH', 'K. Banyak', 2, true),
  (gen_random_uuid()::text, 'KUAH', 'K. Dikit', 3, true),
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
  (gen_random_uuid()::text, 'LEVEL', 'Level 0.25', 10, true),
  (gen_random_uuid()::text, 'LEVEL', 'Level 0.5', 11, true),
  (gen_random_uuid()::text, 'LEVEL', 'Lain-lain', 12, true)
ON CONFLICT ("type", "name") DO UPDATE SET "sortOrder" = EXCLUDED."sortOrder", "active" = true;
