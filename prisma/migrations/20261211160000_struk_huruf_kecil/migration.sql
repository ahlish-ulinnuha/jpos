-- Struk hemat kertas: huruf kecil (Font B) untuk struk, normal untuk dapur.
ALTER TABLE "Outlet" ADD COLUMN "receiptSmall" BOOLEAN NOT NULL DEFAULT true,
ADD COLUMN "kitchenSmall" BOOLEAN NOT NULL DEFAULT false;
