-- AlterTable
ALTER TABLE "homepage_settings" ADD COLUMN     "headline" TEXT,
ADD COLUMN     "hiddenSections" TEXT[] DEFAULT ARRAY[]::TEXT[];

-- CreateEnum
CREATE TYPE "HomepagePlace" AS ENUM ('banner', 'featured');

-- CreateTable
CREATE TABLE "homepage_pick" (
    "id" TEXT NOT NULL,
    "place" "HomepagePlace" NOT NULL,
    "position" INTEGER NOT NULL,
    "productId" TEXT NOT NULL,
    "colourId" TEXT,
    "line" TEXT,
    "theme" TEXT,
    "startsAt" TIMESTAMP(3),
    "endsAt" TIMESTAMP(3),

    CONSTRAINT "homepage_pick_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "homepage_pick_productId_idx" ON "homepage_pick"("productId");

-- CreateIndex
CREATE INDEX "homepage_pick_colourId_idx" ON "homepage_pick"("colourId");

-- CreateIndex
CREATE UNIQUE INDEX "homepage_pick_place_productId_key" ON "homepage_pick"("place", "productId");

-- AddForeignKey
ALTER TABLE "homepage_pick" ADD CONSTRAINT "homepage_pick_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "homepage_pick" ADD CONSTRAINT "homepage_pick_colourId_fkey" FOREIGN KEY ("colourId") REFERENCES "product_colour"("id") ON DELETE SET NULL ON UPDATE CASCADE;
