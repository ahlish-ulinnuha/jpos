-- AlterTable
ALTER TABLE "Sale" ADD COLUMN     "paymentRequest" TEXT,
ADD COLUMN     "paymentRequestReason" TEXT,
ADD COLUMN     "paymentRequestedAt" TIMESTAMP(3),
ADD COLUMN     "paymentRequestedByName" TEXT;

