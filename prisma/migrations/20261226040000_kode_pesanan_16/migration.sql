-- AlterTable
ALTER TABLE "Outlet" ALTER COLUMN "callMax" SET DEFAULT 16;

-- Outlet yang masih memakai batas bawaan lama (20) ikut jadi 16.
UPDATE "Outlet" SET "callMax" = 16 WHERE "callMax" = 20;
