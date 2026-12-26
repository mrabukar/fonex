-- CreateTable
CREATE TABLE "branch" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "city" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "whatsapp" TEXT,
    "openDays" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "opensAt" TEXT,
    "closesAt" TEXT,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "imageUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "branch_pkey" PRIMARY KEY ("id")
);


-- Rules Prisma can't describe in the schema.
CREATE UNIQUE INDEX "branch_name_lower_key" ON "branch"(lower("name"));
ALTER TABLE "branch" ADD CONSTRAINT "branch_position_check" CHECK (("latitude" IS NULL) = ("longitude" IS NULL));
