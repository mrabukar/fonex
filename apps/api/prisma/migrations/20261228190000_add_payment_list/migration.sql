-- Only adds to what is there. Payments saved before this are copied in from the orders, and the orders stay as they are.

-- CreateEnum
CREATE TYPE "PaymentKind" AS ENUM ('received', 'refund', 'door');

-- CreateTable
CREATE TABLE "payment" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "kind" "PaymentKind" NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "receiver" TEXT,
    "reference" TEXT,
    "userId" TEXT NOT NULL,
    "userName" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "undoneAt" TIMESTAMP(3),
    "undoneBy" TEXT,

    CONSTRAINT "payment_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "payment_createdAt_idx" ON "payment"("createdAt");

-- CreateIndex
CREATE INDEX "payment_orderId_idx" ON "payment"("orderId");

-- AddForeignKey
ALTER TABLE "payment" ADD CONSTRAINT "payment_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "shop_order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Rules Prisma can't describe in the schema.
ALTER TABLE "payment" ADD CONSTRAINT "payment_amount_check" CHECK ("amountCents" > 0);
ALTER TABLE "payment" ADD CONSTRAINT "payment_method_check"
  CHECK (("kind" = 'door') = ("method" = 'on_delivery'));

-- Copy what orders already hold. Each order gets one row per kind, with the time and the person
-- of its latest matching history line.
INSERT INTO "payment" ("id", "orderId", "kind", "method", "amountCents", "receiver", "userId", "userName", "createdAt")
SELECT 'earlier-received-' || o."id", o."id", 'received', o."payMethod", o."paidCents", o."payTo",
       COALESCE(e."userId", 'earlier'), COALESCE(e."userName", 'Saved earlier'),
       COALESCE(e."createdAt", o."paidAt", o."updatedAt")
FROM "shop_order" o
LEFT JOIN LATERAL (
  SELECT "userId", "userName", "createdAt" FROM "shop_order_event"
  WHERE "orderId" = o."id" AND "type" = 'payment_received'
  ORDER BY "createdAt" DESC LIMIT 1
) e ON TRUE
WHERE o."paidCents" > 0 AND o."payMethod" <> 'on_delivery';

INSERT INTO "payment" ("id", "orderId", "kind", "method", "amountCents", "receiver", "userId", "userName", "createdAt")
SELECT 'earlier-refund-' || o."id", o."id", 'refund', o."payMethod", o."paidCents", o."payFrom",
       COALESCE(e."userId", 'earlier'), COALESCE(e."userName", 'Saved earlier'),
       COALESCE(e."createdAt", o."updatedAt")
FROM "shop_order" o
LEFT JOIN LATERAL (
  SELECT "userId", "userName", "createdAt" FROM "shop_order_event"
  WHERE "orderId" = o."id" AND "type" IN ('payment_refunded', 'cancelled')
  ORDER BY "createdAt" DESC LIMIT 1
) e ON TRUE
WHERE o."payState" = 'refunded' AND o."paidCents" > 0 AND o."payMethod" <> 'on_delivery';

INSERT INTO "payment" ("id", "orderId", "kind", "method", "amountCents", "userId", "userName", "createdAt")
SELECT 'earlier-door-' || o."id", o."id", 'door', 'on_delivery', o."totalCents" - o."paidCents",
       COALESCE(e."userId", 'earlier'), COALESCE(e."userName", 'Saved earlier'),
       COALESCE(e."createdAt", o."paidAt", o."updatedAt")
FROM "shop_order" o
LEFT JOIN LATERAL (
  SELECT "userId", "userName", "createdAt" FROM "shop_order_event"
  WHERE "orderId" = o."id" AND "type" = 'delivered'
  ORDER BY "createdAt" DESC LIMIT 1
) e ON TRUE
WHERE o."stage" = 'delivered' AND o."totalCents" > o."paidCents";
