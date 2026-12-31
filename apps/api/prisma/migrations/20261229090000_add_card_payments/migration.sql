-- Only adds to what is there.

-- AlterEnum
ALTER TYPE "PaymentMethod" ADD VALUE 'card';

-- AlterTable
ALTER TABLE "shop_order" ADD COLUMN     "cardSession" TEXT,
ADD COLUMN     "payTest" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "shop_order_cardSession_key" ON "shop_order"("cardSession");
