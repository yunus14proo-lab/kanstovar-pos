-- AlterTable
ALTER TABLE "sales" ADD COLUMN     "userId" TEXT;

-- CreateIndex
CREATE INDEX "sales_userId_createdAt_idx" ON "sales"("userId", "createdAt");

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
