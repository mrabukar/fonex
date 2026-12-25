-- CreateEnum
CREATE TYPE "ProductTier" AS ENUM ('flagship', 'mid_range');

-- AlterTable
ALTER TABLE "category" ADD COLUMN     "imageUrl" TEXT,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "tile" TEXT;

-- AlterTable
ALTER TABLE "product" ADD COLUMN     "batteryMah" INTEGER,
ADD COLUMN     "brandId" TEXT,
ADD COLUMN     "code" TEXT,
ADD COLUMN     "preOrder" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "priceOnRequest" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "screenInches" DOUBLE PRECISION,
ADD COLUMN     "slug" TEXT,
ADD COLUMN     "specs" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN     "summary" TEXT,
ADD COLUMN     "tag" TEXT,
ADD COLUMN     "tier" "ProductTier",
ADD COLUMN     "visible" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "warranty" TEXT;

-- CreateTable
CREATE TABLE "brand" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "brand_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_colour" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "swatch" TEXT NOT NULL,
    "tile" TEXT,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_colour_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_image" (
    "id" TEXT NOT NULL,
    "colourId" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_image_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_size" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "label" TEXT NOT NULL DEFAULT '',
    "priceCents" INTEGER,
    "oldPriceCents" INTEGER,
    "position" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "product_size_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "product_variant" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "colourId" TEXT NOT NULL,
    "sizeId" TEXT NOT NULL,
    "available" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "product_variant_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "brand_slug_key" ON "brand"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "product_colour_productId_name_key" ON "product_colour"("productId", "name");

-- CreateIndex
CREATE UNIQUE INDEX "product_colour_id_productId_key" ON "product_colour"("id", "productId");

-- CreateIndex
CREATE INDEX "product_image_colourId_idx" ON "product_image"("colourId");

-- CreateIndex
CREATE UNIQUE INDEX "product_size_productId_label_key" ON "product_size"("productId", "label");

-- CreateIndex
CREATE UNIQUE INDEX "product_size_id_productId_key" ON "product_size"("id", "productId");

-- CreateIndex
CREATE INDEX "product_variant_productId_idx" ON "product_variant"("productId");

-- CreateIndex
CREATE INDEX "product_variant_sizeId_idx" ON "product_variant"("sizeId");

-- CreateIndex
CREATE UNIQUE INDEX "product_variant_colourId_sizeId_key" ON "product_variant"("colourId", "sizeId");

-- CreateIndex
CREATE UNIQUE INDEX "product_slug_key" ON "product"("slug");

-- CreateIndex
CREATE INDEX "product_brandId_idx" ON "product"("brandId");

-- AddForeignKey
ALTER TABLE "product_colour" ADD CONSTRAINT "product_colour_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_image" ADD CONSTRAINT "product_image_colourId_fkey" FOREIGN KEY ("colourId") REFERENCES "product_colour"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_size" ADD CONSTRAINT "product_size_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_colourId_productId_fkey" FOREIGN KEY ("colourId", "productId") REFERENCES "product_colour"("id", "productId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_variant" ADD CONSTRAINT "product_variant_sizeId_productId_fkey" FOREIGN KEY ("sizeId", "productId") REFERENCES "product_size"("id", "productId") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product" ADD CONSTRAINT "product_brandId_fkey" FOREIGN KEY ("brandId") REFERENCES "brand"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules Prisma can't describe in the schema.

-- "KXD" and "Kxd" count as the same brand.
CREATE UNIQUE INDEX "brand_name_lower_key" ON "brand"(lower("name"));

ALTER TABLE "product_size" ADD CONSTRAINT "product_size_price_check"
  CHECK ("priceCents" IS NULL OR "priceCents" > 0);

-- An old price only makes sense above a current price.
ALTER TABLE "product_size" ADD CONSTRAINT "product_size_old_price_check"
  CHECK ("oldPriceCents" IS NULL OR ("priceCents" IS NOT NULL AND "oldPriceCents" > "priceCents"));
