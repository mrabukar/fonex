-- Only adds to what is there. Orders that already exist stay as they are: paid when they arrive.

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('on_delivery', 'evc_plus', 'edahab', 'zaad', 'premier_wallet');

-- CreateEnum
CREATE TYPE "PayState" AS ENUM ('later', 'waiting', 'checking', 'not_found', 'part', 'paid', 'refund_due', 'refunded');

-- AlterEnum

ALTER TYPE "OrderEventType" ADD VALUE 'payment_sent';
ALTER TYPE "OrderEventType" ADD VALUE 'payment_received';
ALTER TYPE "OrderEventType" ADD VALUE 'payment_not_found';
ALTER TYPE "OrderEventType" ADD VALUE 'payment_undone';
ALTER TYPE "OrderEventType" ADD VALUE 'payment_changed';
ALTER TYPE "OrderEventType" ADD VALUE 'payment_refunded';

-- AlterTable
ALTER TABLE "shop_order" ADD COLUMN     "paidCents" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "payFrom" TEXT,
ADD COLUMN     "payMethod" "PaymentMethod" NOT NULL DEFAULT 'on_delivery',
ADD COLUMN     "paySentAt" TIMESTAMP(3),
ADD COLUMN     "payState" "PayState" NOT NULL DEFAULT 'later',
ADD COLUMN     "payTo" TEXT;

-- CreateTable
CREATE TABLE "pay_account" (
    "id" TEXT NOT NULL,
    "wallet" "PaymentMethod" NOT NULL,
    "branchId" TEXT,
    "receiver" TEXT NOT NULL,
    "holderName" TEXT NOT NULL,
    "testedAt" TIMESTAMP(3),
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pay_account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pay_account_change" (
    "id" TEXT NOT NULL,
    "accountId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pay_account_change_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pay_account_wallet_branchId_key" ON "pay_account"("wallet", "branchId");

-- CreateIndex
CREATE INDEX "pay_account_change_createdAt_idx" ON "pay_account_change"("createdAt");

-- CreateIndex
CREATE INDEX "shop_order_payState_idx" ON "shop_order"("payState");

-- AddForeignKey
ALTER TABLE "pay_account" ADD CONSTRAINT "pay_account_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pay_account_change" ADD CONSTRAINT "pay_account_change_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "pay_account"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules Prisma can't describe in the schema.
-- One main number for each wallet. The index above doesn't stop two rows without a branch.
CREATE UNIQUE INDEX "pay_account_main_key" ON "pay_account"("wallet") WHERE "branchId" IS NULL;
ALTER TABLE "pay_account" ADD CONSTRAINT "pay_account_tested_check"
  CHECK ("wallet" <> 'on_delivery' AND (NOT "active" OR "testedAt" IS NOT NULL));
ALTER TABLE "shop_order" ADD CONSTRAINT "shop_order_paid_check" CHECK ("paidCents" >= 0);
