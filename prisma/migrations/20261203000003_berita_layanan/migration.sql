-- CreateEnum
CREATE TYPE "KategoriBerita" AS ENUM ('PENGUMUMAN', 'KEGIATAN', 'KEAMANAN', 'UMUM');

-- CreateEnum
CREATE TYPE "StatusBerita" AS ENUM ('DRAFT', 'TERBIT', 'ARSIP');

-- CreateEnum
CREATE TYPE "JenisLayanan" AS ENUM ('SURAT_PENGANTAR', 'KETERANGAN_DOMISILI', 'PENGADUAN', 'LAINNYA');

-- CreateEnum
CREATE TYPE "StatusLayanan" AS ENUM ('MENUNGGU', 'DIPROSES', 'SELESAI', 'DITOLAK');

-- CreateTable
CREATE TABLE "Berita" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "judul" TEXT NOT NULL,
    "ringkasan" TEXT,
    "isi" TEXT NOT NULL,
    "kategori" "KategoriBerita" NOT NULL DEFAULT 'PENGUMUMAN',
    "status" "StatusBerita" NOT NULL DEFAULT 'TERBIT',
    "dipublikasiPada" TIMESTAMP(3),
    "penulisId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Berita_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PermohonanLayanan" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "pemohonId" TEXT NOT NULL,
    "jenis" "JenisLayanan" NOT NULL,
    "judul" TEXT NOT NULL,
    "keterangan" TEXT NOT NULL,
    "status" "StatusLayanan" NOT NULL DEFAULT 'MENUNGGU',
    "catatanPengurus" TEXT,
    "diprosesOlehId" TEXT,
    "diprosesPada" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PermohonanLayanan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Berita_orgUnitId_status_dipublikasiPada_idx" ON "Berita"("orgUnitId", "status", "dipublikasiPada");

-- CreateIndex
CREATE INDEX "PermohonanLayanan_orgUnitId_status_createdAt_idx" ON "PermohonanLayanan"("orgUnitId", "status", "createdAt");

-- CreateIndex
CREATE INDEX "PermohonanLayanan_pemohonId_createdAt_idx" ON "PermohonanLayanan"("pemohonId", "createdAt");

-- AddForeignKey
ALTER TABLE "Berita" ADD CONSTRAINT "Berita_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Berita" ADD CONSTRAINT "Berita_penulisId_fkey" FOREIGN KEY ("penulisId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermohonanLayanan" ADD CONSTRAINT "PermohonanLayanan_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermohonanLayanan" ADD CONSTRAINT "PermohonanLayanan_pemohonId_fkey" FOREIGN KEY ("pemohonId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PermohonanLayanan" ADD CONSTRAINT "PermohonanLayanan_diprosesOlehId_fkey" FOREIGN KEY ("diprosesOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
