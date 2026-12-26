-- CreateTable
CREATE TABLE "product_branch" (
    "productId" TEXT NOT NULL,
    "branchId" TEXT NOT NULL,

    CONSTRAINT "product_branch_pkey" PRIMARY KEY ("productId","branchId")
);

-- CreateIndex
CREATE INDEX "product_branch_branchId_idx" ON "product_branch"("branchId");

-- AddForeignKey
ALTER TABLE "product_branch" ADD CONSTRAINT "product_branch_productId_fkey" FOREIGN KEY ("productId") REFERENCES "product"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "product_branch" ADD CONSTRAINT "product_branch_branchId_fkey" FOREIGN KEY ("branchId") REFERENCES "branch"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
