-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "receiptMainTitle" TEXT,
ADD COLUMN     "receiptSectionsFirst" BOOLEAN NOT NULL DEFAULT false;

