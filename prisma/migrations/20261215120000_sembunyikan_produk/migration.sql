-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "kasirCanHideProducts" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "HiddenProduct" (
    "outletId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "hiddenBy" TEXT NOT NULL,
    "hiddenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "HiddenProduct_pkey" PRIMARY KEY ("outletId","productId")
);

-- AddForeignKey
ALTER TABLE "HiddenProduct" ADD CONSTRAINT "HiddenProduct_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HiddenProduct" ADD CONSTRAINT "HiddenProduct_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

