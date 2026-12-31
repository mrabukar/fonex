-- Only adds to what is there. Products and orders that exist keep an empty cost.

-- AlterTable
ALTER TABLE "product_size" ADD COLUMN     "costCents" INTEGER;

-- AlterTable
ALTER TABLE "shop_order_item" ADD COLUMN     "costCents" INTEGER;

ALTER TABLE "product_size" ADD CONSTRAINT "product_size_cost_check" CHECK ("costCents" > 0);
ALTER TABLE "shop_order_item" ADD CONSTRAINT "shop_order_item_cost_check" CHECK ("costCents" > 0);
