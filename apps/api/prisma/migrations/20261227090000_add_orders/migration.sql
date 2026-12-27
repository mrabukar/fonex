-- CreateEnum
CREATE TYPE "OrderStage" AS ENUM ('to_confirm', 'ready', 'with_driver', 'delivered', 'cancelled');

-- CreateEnum
CREATE TYPE "DeliveryType" AS ENUM ('deliver', 'collect');

-- CreateTable
CREATE TABLE "shop_order" (
    "id" TEXT NOT NULL,
    "number" TEXT NOT NULL,
    "clientKey" TEXT NOT NULL,
    "stage" "OrderStage" NOT NULL DEFAULT 'to_confirm',
    "customerName" TEXT NOT NULL,
    "customerPhone" TEXT NOT NULL,
    "customerEmail" TEXT,
    "deliveryType" "DeliveryType" NOT NULL,
    "region" TEXT,
    "district" TEXT,
    "landmark" TEXT,
    "note" TEXT,
    "branchId" TEXT,
    "branchName" TEXT,
    "subtotalCents" INTEGER NOT NULL,
    "deliveryCents" INTEGER NOT NULL,
    "totalCents" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "shop_order_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "shop_order_item" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "colour" TEXT NOT NULL,
    "size" TEXT NOT NULL,
    "imageUrl" TEXT NOT NULL,
    "tile" TEXT,
    "unitCents" INTEGER NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "shop_order_item_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "shop_order_number_key" ON "shop_order"("number");

-- CreateIndex
CREATE UNIQUE INDEX "shop_order_clientKey_key" ON "shop_order"("clientKey");

-- CreateIndex
CREATE INDEX "shop_order_branchId_idx" ON "shop_order"("branchId");

-- CreateIndex
CREATE INDEX "shop_order_item_orderId_idx" ON "shop_order_item"("orderId");

-- CreateIndex
CREATE INDEX "shop_order_item_productId_idx" ON "shop_order_item"("productId");

-- CreateIndex
CREATE INDEX "shop_order_item_variantId_idx" ON "shop_order_item"("variantId");

-- CreateIndex
CREATE INDEX "shop_order_item_imageUrl_idx" ON "shop_order_item"("imageUrl");

-- AddForeignKey
ALTER TABLE "shop_order" ADD CONSTRAINT "shop_order_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "shop_order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "product_variant"("id") ON DELETE SET NULL ON UPDATE CASCADE;


-- Rules Prisma can't describe in the schema.
ALTER TABLE "shop_order" ADD CONSTRAINT "shop_order_totals_check"
  CHECK ("subtotalCents" >= 0 AND "deliveryCents" >= 0 AND "totalCents" = "subtotalCents" + "deliveryCents");
ALTER TABLE "shop_order" ADD CONSTRAINT "shop_order_place_check" CHECK (
  CASE "deliveryType"
    WHEN 'deliver' THEN "region" IS NOT NULL AND "district" IS NOT NULL AND "landmark" IS NOT NULL AND "branchId" IS NULL
    ELSE "branchId" IS NOT NULL AND "branchName" IS NOT NULL
  END
);
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_amounts_check"
  CHECK ("quantity" >= 1 AND "unitCents" > 0);
