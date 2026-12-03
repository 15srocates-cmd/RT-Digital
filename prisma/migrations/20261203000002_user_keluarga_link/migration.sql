-- AlterTable
ALTER TABLE "User" ADD COLUMN "keluargaId" TEXT;

-- CreateIndex
CREATE INDEX "User_keluargaId_idx" ON "User"("keluargaId");

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE SET NULL ON UPDATE CASCADE;
