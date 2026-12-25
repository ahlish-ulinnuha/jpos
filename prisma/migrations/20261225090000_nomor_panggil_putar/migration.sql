-- DropIndex
DROP INDEX "Sale_outletId_callDate_callNumber_key";

-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "callMax" INTEGER NOT NULL DEFAULT 20;

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "callSeq" INTEGER;

-- Nomor panggil yang sudah terisi (dari versi sebelumnya) jadi urutan hariannya.
UPDATE "Sale" SET "callSeq" = "callNumber" WHERE "callNumber" IS NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "Sale_outletId_callDate_callSeq_key" ON "Sale"("outletId", "callDate", "callSeq");

