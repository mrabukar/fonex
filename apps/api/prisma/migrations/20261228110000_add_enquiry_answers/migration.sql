-- Only adds to what is there. Messages that already exist stay as they are.

-- AlterTable
ALTER TABLE "ContactSubmission" ADD COLUMN     "answeredAt" TIMESTAMP(3),
ADD COLUMN     "answeredById" TEXT,
ADD COLUMN     "answeredByName" TEXT,
ALTER COLUMN "email" DROP NOT NULL;
