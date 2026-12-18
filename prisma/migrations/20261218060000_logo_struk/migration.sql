-- CreateTable
CREATE TABLE "ReceiptLogo" (
    "outletId" TEXT NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "bits" TEXT NOT NULL,
    "png" TEXT NOT NULL,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ReceiptLogo_pkey" PRIMARY KEY ("outletId")
);

-- AddForeignKey
ALTER TABLE "ReceiptLogo" ADD CONSTRAINT "ReceiptLogo_outletId_fkey" FOREIGN KEY ("outletId") REFERENCES "Outlet"("id") ON DELETE CASCADE ON UPDATE CASCADE;

