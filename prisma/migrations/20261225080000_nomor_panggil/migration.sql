-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "callDate" TEXT,
ADD COLUMN     "callNumber" INTEGER;

-- CreateIndex
CREATE UNIQUE INDEX "Sale_outletId_callDate_callNumber_key" ON "Sale"("outletId", "callDate", "callNumber");

