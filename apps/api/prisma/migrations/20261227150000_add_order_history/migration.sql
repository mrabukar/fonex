-- Only adds to what is there. Orders that already exist stay as they are.

-- CreateEnum
CREATE TYPE "OrderEventType" AS ENUM ('confirmed', 'with_driver', 'delivered', 'back', 'no_answer', 'cancelled');

-- AlterTable
ALTER TABLE "shop_order" ADD COLUMN     "missedCalls" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "paidAt" TIMESTAMP(3),
ADD COLUMN     "teamNote" TEXT;

-- CreateTable
CREATE TABLE "shop_order_event" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "type" "OrderEventType" NOT NULL,
    "detail" TEXT,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "shop_order_event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "shop_order_event_orderId_idx" ON "shop_order_event"("orderId");

-- CreateIndex
CREATE INDEX "shop_order_stage_createdAt_idx" ON "shop_order"("stage", "createdAt");

-- AddForeignKey
ALTER TABLE "shop_order_event" ADD CONSTRAINT "shop_order_event_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "shop_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;
