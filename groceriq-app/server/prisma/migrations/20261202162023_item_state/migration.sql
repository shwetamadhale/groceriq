-- CreateEnum
CREATE TYPE "ItemState" AS ENUM ('ACTIVE', 'USED', 'WASTED');

-- DropIndex
DROP INDEX "PantryItem_userId_expiryDate_idx";

-- AlterTable
ALTER TABLE "PantryItem" ADD COLUMN     "removedAt" TIMESTAMP(3),
ADD COLUMN     "state" "ItemState" NOT NULL DEFAULT 'ACTIVE';

-- CreateIndex
CREATE INDEX "PantryItem_userId_state_expiryDate_idx" ON "PantryItem"("userId", "state", "expiryDate");
