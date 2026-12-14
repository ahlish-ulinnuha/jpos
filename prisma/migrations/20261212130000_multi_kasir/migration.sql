-- Kode kasir untuk nomor invoice: Owner "00", kasir "01", "02", ... urut sesuai tanggal dibuat.
ALTER TABLE "User" ADD COLUMN "code" TEXT NOT NULL DEFAULT '01';
UPDATE "User" u SET "code" = lpad(x.n::text, 2, '0')
FROM (
  SELECT "id", row_number() OVER (PARTITION BY "outletId" ORDER BY ("role" = 'OWNER') DESC, "createdAt", "id") - 1 AS n
  FROM "User"
) x
WHERE u."id" = x."id";
CREATE UNIQUE INDEX "User_outletId_code_key" ON "User"("outletId", "code");

-- Kunci layar otomatis.
ALTER TABLE "Outlet" ADD COLUMN "autoLockMinutes" INTEGER NOT NULL DEFAULT 5;

-- Kunci order tersimpan yang sedang dibuka di satu tablet.
ALTER TABLE "Sale" ADD COLUMN "lockedById" TEXT,
ADD COLUMN "lockedByName" TEXT,
ADD COLUMN "lockedAt" TIMESTAMP(3);
