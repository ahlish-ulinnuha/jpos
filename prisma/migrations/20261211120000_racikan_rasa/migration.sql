-- AlterEnum
ALTER TYPE "OptionType" ADD VALUE 'RASA';

-- AlterTable
ALTER TABLE "Sale" ADD COLUMN "rasa" TEXT;
