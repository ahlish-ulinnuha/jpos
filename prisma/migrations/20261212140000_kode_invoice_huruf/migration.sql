-- Nomor invoice SBJGGK1/yymmdd/unix: kode outlet & kasir jadi huruf/angka.
UPDATE "Outlet" SET "code" = 'GG' WHERE "name" = 'Jagoan Gogorante' AND "code" = '01';
UPDATE "User" SET "code" = 'OW' WHERE "role" = 'OWNER' AND "code" = '00';
UPDATE "User" SET "code" = 'K' || substr("code", 2, 1) WHERE "role" = 'KASIR' AND "code" ~ '^0[1-9]$';
