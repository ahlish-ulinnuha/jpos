-- AlterTable
ALTER TABLE "Outlet" ADD COLUMN     "pointMode" TEXT NOT NULL DEFAULT 'EVERY',
ADD COLUMN     "pointTiers" JSONB;

