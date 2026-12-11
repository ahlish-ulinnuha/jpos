-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN "receiptHeader" TEXT,
ADD COLUMN "receiptFooter" TEXT;

-- AlterTable
ALTER TABLE "Category" ADD COLUMN "receiptSection" BOOLEAN NOT NULL DEFAULT false;

-- Minuman, Dessert, dan Snack dicetak di bagian sendiri sebagai bawaan.
UPDATE "Category" SET "receiptSection" = true WHERE "name" IN ('Minuman', 'Dessert', 'Snack');
