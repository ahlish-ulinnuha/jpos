-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "paymentApprovedByName" TEXT,
ADD COLUMN     "paymentBefore" TEXT,
ADD COLUMN     "paymentChangeReason" TEXT,
ADD COLUMN     "paymentChangedAt" TIMESTAMP(3),
ADD COLUMN     "paymentChangedByName" TEXT;

