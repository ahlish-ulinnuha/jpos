-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "loginPasswordHash" TEXT,
ADD COLUMN     "loginUsername" TEXT,
ADD COLUMN     "loginVersion" INTEGER NOT NULL DEFAULT 0;

-- CreateIndex
CREATE UNIQUE INDEX "Outlet_loginUsername_key" ON "Outlet"("loginUsername");

