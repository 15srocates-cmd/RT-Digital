-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "OrgType" AS ENUM ('KOTA', 'KECAMATAN', 'KELURAHAN', 'RW', 'RT');

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('SUPER_ADMIN', 'ADMIN_KOTA', 'KETUA_RW', 'OPERATOR_KELURAHAN', 'KETUA_RT', 'SEKRETARIS_RT', 'BENDAHARA_RT', 'WARGA');

-- CreateEnum
CREATE TYPE "StatusHuni" AS ENUM ('TETAP', 'SEMENTARA', 'KOSONG', 'CAMPURAN');

-- CreateEnum
CREATE TYPE "JenisDomisili" AS ENUM ('TETAP', 'SEMENTARA');

-- CreateEnum
CREATE TYPE "StatusHunian" AS ENUM ('AKTIF', 'SELESAI');

-- CreateEnum
CREATE TYPE "StatusWilayah" AS ENUM ('DALAM_WILAYAH', 'LUAR_WILAYAH', 'PERLU_VERIFIKASI');

-- CreateEnum
CREATE TYPE "StatusData" AS ENUM ('LENGKAP', 'SEBAGIAN');

-- CreateEnum
CREATE TYPE "JenisKelamin" AS ENUM ('L', 'P');

-- CreateEnum
CREATE TYPE "ObjekIuran" AS ENUM ('RUMAH', 'KK', 'JIWA', 'SUKARELA');

-- CreateEnum
CREATE TYPE "MetodeHitung" AS ENUM ('TETAP', 'PER_OBJEK', 'PERSENTASE', 'MANUAL');

-- CreateEnum
CREATE TYPE "DasarPersentase" AS ENUM ('TAGIHAN_DITETAPKAN', 'PEMBAYARAN_DITERIMA', 'TOTAL_PENERIMAAN', 'JENIS_TERTENTU');

-- CreateEnum
CREATE TYPE "PeriodeIuran" AS ENUM ('BULANAN', 'TRIWULAN', 'TAHUNAN', 'INSIDENTAL');

-- CreateEnum
CREATE TYPE "StatusTagihan" AS ENUM ('DRAFT', 'TERBIT', 'SEBAGIAN', 'LUNAS', 'BATAL');

-- CreateEnum
CREATE TYPE "MetodePembayaran" AS ENUM ('TUNAI', 'TRANSFER', 'QRIS');

-- CreateEnum
CREATE TYPE "JenisKas" AS ENUM ('MASUK', 'KELUAR');

-- CreateEnum
CREATE TYPE "MetodeKontribusi" AS ENUM ('TETAP', 'PERSENTASE');

-- CreateEnum
CREATE TYPE "StatusSetoran" AS ENUM ('DRAFT', 'DIKIRIM', 'TERVERIFIKASI');

-- CreateEnum
CREATE TYPE "JenisImport" AS ENUM ('RUMAH', 'KK');

-- CreateEnum
CREATE TYPE "StatusImport" AS ENUM ('DRAFT', 'VALIDASI', 'SIAP_KOMIT', 'SELESAI', 'GAGAL');

-- CreateEnum
CREATE TYPE "StatusBarisImport" AS ENUM ('VALID', 'TIDAK_VALID', 'DIKOMIT');

-- CreateTable
CREATE TABLE "OrgUnit" (
    "id" TEXT NOT NULL,
    "type" "OrgType" NOT NULL,
    "parentId" TEXT,
    "kode" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "path" TEXT NOT NULL,
    "alamat" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrgUnit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "email" TEXT,
    "noHp" TEXT,
    "passwordHash" TEXT NOT NULL,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UserRole" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "selesai" TIMESTAMP(3),
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserRole_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Rumah" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "kode" TEXT NOT NULL,
    "alamat" TEXT NOT NULL,
    "jalan" TEXT,
    "nomor" TEXT,
    "statusHuni" "StatusHuni" NOT NULL DEFAULT 'KOSONG',
    "pemilikNama" TEXT,
    "pemilikKontak" TEXT,
    "pemilikWargaId" TEXT,
    "catatan" TEXT,
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Rumah_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Keluarga" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT,
    "noKK" TEXT,
    "namaKepalaKeluarga" TEXT,
    "alamatKK" TEXT,
    "rtAsal" TEXT,
    "rwAsal" TEXT,
    "kelurahanAsal" TEXT,
    "statusWilayah" "StatusWilayah" NOT NULL DEFAULT 'PERLU_VERIFIKASI',
    "statusData" "StatusData" NOT NULL DEFAULT 'SEBAGIAN',
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Keluarga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Warga" (
    "id" TEXT NOT NULL,
    "keluargaId" TEXT NOT NULL,
    "nik" TEXT,
    "nama" TEXT NOT NULL,
    "jenisKelamin" "JenisKelamin",
    "tempatLahir" TEXT,
    "tanggalLahir" TIMESTAMP(3),
    "agama" TEXT,
    "pendidikan" TEXT,
    "pekerjaan" TEXT,
    "kewarganegaraan" TEXT NOT NULL DEFAULT 'WNI',
    "hubunganKeluarga" TEXT,
    "tempatAsal" TEXT,
    "noHp" TEXT,
    "statusData" "StatusData" NOT NULL DEFAULT 'SEBAGIAN',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Warga_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Hunian" (
    "id" TEXT NOT NULL,
    "rumahId" TEXT NOT NULL,
    "keluargaId" TEXT NOT NULL,
    "jenisDomisili" "JenisDomisili" NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL,
    "selesai" TIMESTAMP(3),
    "status" "StatusHunian" NOT NULL DEFAULT 'AKTIF',
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Hunian_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JenisIuran" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "nama" TEXT NOT NULL,
    "objek" "ObjekIuran" NOT NULL,
    "metodeHitung" "MetodeHitung" NOT NULL,
    "nominalDefault" INTEGER,
    "persentase" DECIMAL(5,2),
    "dasarPersentase" "DasarPersentase",
    "jenisDasarId" TEXT,
    "periode" "PeriodeIuran" NOT NULL,
    "aktifDari" TIMESTAMP(3) NOT NULL,
    "aktifSampai" TIMESTAMP(3),
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "JenisIuran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "NilaiIuranObjek" (
    "id" TEXT NOT NULL,
    "jenisIuranId" TEXT NOT NULL,
    "rumahId" TEXT,
    "keluargaId" TEXT,
    "nominal" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "NilaiIuranObjek_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PengecualianIuran" (
    "id" TEXT NOT NULL,
    "jenisIuranId" TEXT NOT NULL,
    "rumahId" TEXT,
    "keluargaId" TEXT,
    "alasan" TEXT NOT NULL,
    "mulai" TIMESTAMP(3) NOT NULL,
    "selesai" TIMESTAMP(3),
    "disetujuiOlehId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PengecualianIuran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tagihan" (
    "id" TEXT NOT NULL,
    "jenisIuranId" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "objekKey" TEXT NOT NULL,
    "rumahId" TEXT,
    "keluargaId" TEXT,
    "nominal" INTEGER NOT NULL,
    "status" "StatusTagihan" NOT NULL DEFAULT 'DRAFT',
    "jatuhTempo" TIMESTAMP(3),
    "aturanSnapshot" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Tagihan_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Pembayaran" (
    "id" TEXT NOT NULL,
    "rumahId" TEXT,
    "keluargaId" TEXT,
    "tanggal" TIMESTAMP(3) NOT NULL,
    "total" INTEGER NOT NULL,
    "metode" "MetodePembayaran" NOT NULL,
    "buktiUrl" TEXT,
    "diterimaOlehId" TEXT,
    "catatan" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Pembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AlokasiPembayaran" (
    "id" TEXT NOT NULL,
    "pembayaranId" TEXT NOT NULL,
    "tagihanId" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AlokasiPembayaran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "KasTransaksi" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "tanggal" TIMESTAMP(3) NOT NULL,
    "jenis" "JenisKas" NOT NULL,
    "kategori" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "deskripsi" TEXT NOT NULL,
    "referensi" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "KasTransaksi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AturanKontribusi" (
    "id" TEXT NOT NULL,
    "dariOrgUnitId" TEXT NOT NULL,
    "keOrgUnitId" TEXT NOT NULL,
    "jenisIuranId" TEXT,
    "metode" "MetodeKontribusi" NOT NULL,
    "nilai" DECIMAL(12,2) NOT NULL,
    "dasarPersentase" "DasarPersentase",
    "periodeMulai" TIMESTAMP(3) NOT NULL,
    "periodeSelesai" TIMESTAMP(3),
    "aktif" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AturanKontribusi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setoran" (
    "id" TEXT NOT NULL,
    "aturanKontribusiId" TEXT NOT NULL,
    "periode" TEXT NOT NULL,
    "nominal" INTEGER NOT NULL,
    "tanggal" TIMESTAMP(3),
    "buktiUrl" TEXT,
    "status" "StatusSetoran" NOT NULL DEFAULT 'DRAFT',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Setoran_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportBatch" (
    "id" TEXT NOT NULL,
    "orgUnitId" TEXT NOT NULL,
    "jenis" "JenisImport" NOT NULL,
    "namaFile" TEXT NOT NULL,
    "status" "StatusImport" NOT NULL DEFAULT 'DRAFT',
    "totalBaris" INTEGER NOT NULL DEFAULT 0,
    "berhasil" INTEGER NOT NULL DEFAULT 0,
    "gagal" INTEGER NOT NULL DEFAULT 0,
    "dibuatOlehId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportBatch_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportRow" (
    "id" TEXT NOT NULL,
    "batchId" TEXT NOT NULL,
    "nomorBaris" INTEGER NOT NULL,
    "data" JSONB NOT NULL,
    "status" "StatusBarisImport" NOT NULL DEFAULT 'VALID',
    "pesan" TEXT,
    "targetId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ImportRow_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorId" TEXT,
    "orgUnitId" TEXT,
    "aksi" TEXT NOT NULL,
    "entitas" TEXT NOT NULL,
    "entitasId" TEXT,
    "sebelum" JSONB,
    "sesudah" JSONB,
    "ip" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "OrgUnit_path_idx" ON "OrgUnit"("path");

-- CreateIndex
CREATE UNIQUE INDEX "OrgUnit_parentId_kode_key" ON "OrgUnit"("parentId", "kode");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_noHp_key" ON "User"("noHp");

-- CreateIndex
CREATE INDEX "UserRole_orgUnitId_role_idx" ON "UserRole"("orgUnitId", "role");

-- CreateIndex
CREATE UNIQUE INDEX "UserRole_userId_orgUnitId_role_key" ON "UserRole"("userId", "orgUnitId", "role");

-- CreateIndex
CREATE INDEX "Rumah_statusHuni_idx" ON "Rumah"("statusHuni");

-- CreateIndex
CREATE UNIQUE INDEX "Rumah_orgUnitId_kode_key" ON "Rumah"("orgUnitId", "kode");

-- CreateIndex
CREATE UNIQUE INDEX "Keluarga_noKK_key" ON "Keluarga"("noKK");

-- CreateIndex
CREATE INDEX "Keluarga_orgUnitId_idx" ON "Keluarga"("orgUnitId");

-- CreateIndex
CREATE INDEX "Keluarga_statusWilayah_idx" ON "Keluarga"("statusWilayah");

-- CreateIndex
CREATE UNIQUE INDEX "Warga_nik_key" ON "Warga"("nik");

-- CreateIndex
CREATE INDEX "Warga_keluargaId_idx" ON "Warga"("keluargaId");

-- CreateIndex
CREATE INDEX "Warga_nama_idx" ON "Warga"("nama");

-- CreateIndex
CREATE INDEX "Hunian_rumahId_status_idx" ON "Hunian"("rumahId", "status");

-- CreateIndex
CREATE INDEX "Hunian_keluargaId_status_idx" ON "Hunian"("keluargaId", "status");

-- CreateIndex
CREATE INDEX "JenisIuran_orgUnitId_aktifDari_idx" ON "JenisIuran"("orgUnitId", "aktifDari");

-- CreateIndex
CREATE UNIQUE INDEX "JenisIuran_orgUnitId_nama_aktifDari_key" ON "JenisIuran"("orgUnitId", "nama", "aktifDari");

-- CreateIndex
CREATE INDEX "NilaiIuranObjek_jenisIuranId_idx" ON "NilaiIuranObjek"("jenisIuranId");

-- CreateIndex
CREATE INDEX "NilaiIuranObjek_rumahId_idx" ON "NilaiIuranObjek"("rumahId");

-- CreateIndex
CREATE INDEX "NilaiIuranObjek_keluargaId_idx" ON "NilaiIuranObjek"("keluargaId");

-- CreateIndex
CREATE INDEX "PengecualianIuran_jenisIuranId_mulai_selesai_idx" ON "PengecualianIuran"("jenisIuranId", "mulai", "selesai");

-- CreateIndex
CREATE INDEX "Tagihan_status_jatuhTempo_idx" ON "Tagihan"("status", "jatuhTempo");

-- CreateIndex
CREATE INDEX "Tagihan_rumahId_periode_idx" ON "Tagihan"("rumahId", "periode");

-- CreateIndex
CREATE INDEX "Tagihan_keluargaId_periode_idx" ON "Tagihan"("keluargaId", "periode");

-- CreateIndex
CREATE UNIQUE INDEX "Tagihan_jenisIuranId_periode_objekKey_key" ON "Tagihan"("jenisIuranId", "periode", "objekKey");

-- CreateIndex
CREATE INDEX "Pembayaran_tanggal_idx" ON "Pembayaran"("tanggal");

-- CreateIndex
CREATE INDEX "AlokasiPembayaran_tagihanId_idx" ON "AlokasiPembayaran"("tagihanId");

-- CreateIndex
CREATE UNIQUE INDEX "AlokasiPembayaran_pembayaranId_tagihanId_key" ON "AlokasiPembayaran"("pembayaranId", "tagihanId");

-- CreateIndex
CREATE INDEX "KasTransaksi_orgUnitId_tanggal_idx" ON "KasTransaksi"("orgUnitId", "tanggal");

-- CreateIndex
CREATE INDEX "AturanKontribusi_dariOrgUnitId_keOrgUnitId_periodeMulai_idx" ON "AturanKontribusi"("dariOrgUnitId", "keOrgUnitId", "periodeMulai");

-- CreateIndex
CREATE UNIQUE INDEX "Setoran_aturanKontribusiId_periode_key" ON "Setoran"("aturanKontribusiId", "periode");

-- CreateIndex
CREATE INDEX "ImportBatch_orgUnitId_createdAt_idx" ON "ImportBatch"("orgUnitId", "createdAt");

-- CreateIndex
CREATE INDEX "ImportRow_batchId_status_idx" ON "ImportRow"("batchId", "status");

-- CreateIndex
CREATE INDEX "AuditLog_orgUnitId_createdAt_idx" ON "AuditLog"("orgUnitId", "createdAt");

-- CreateIndex
CREATE INDEX "AuditLog_entitas_entitasId_idx" ON "AuditLog"("entitas", "entitasId");

-- AddForeignKey
ALTER TABLE "OrgUnit" ADD CONSTRAINT "OrgUnit_parentId_fkey" FOREIGN KEY ("parentId") REFERENCES "OrgUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserRole" ADD CONSTRAINT "UserRole_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rumah" ADD CONSTRAINT "Rumah_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Rumah" ADD CONSTRAINT "Rumah_pemilikWargaId_fkey" FOREIGN KEY ("pemilikWargaId") REFERENCES "Warga"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Keluarga" ADD CONSTRAINT "Keluarga_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Warga" ADD CONSTRAINT "Warga_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hunian" ADD CONSTRAINT "Hunian_rumahId_fkey" FOREIGN KEY ("rumahId") REFERENCES "Rumah"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Hunian" ADD CONSTRAINT "Hunian_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JenisIuran" ADD CONSTRAINT "JenisIuran_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JenisIuran" ADD CONSTRAINT "JenisIuran_jenisDasarId_fkey" FOREIGN KEY ("jenisDasarId") REFERENCES "JenisIuran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiIuranObjek" ADD CONSTRAINT "NilaiIuranObjek_jenisIuranId_fkey" FOREIGN KEY ("jenisIuranId") REFERENCES "JenisIuran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiIuranObjek" ADD CONSTRAINT "NilaiIuranObjek_rumahId_fkey" FOREIGN KEY ("rumahId") REFERENCES "Rumah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "NilaiIuranObjek" ADD CONSTRAINT "NilaiIuranObjek_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengecualianIuran" ADD CONSTRAINT "PengecualianIuran_jenisIuranId_fkey" FOREIGN KEY ("jenisIuranId") REFERENCES "JenisIuran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengecualianIuran" ADD CONSTRAINT "PengecualianIuran_rumahId_fkey" FOREIGN KEY ("rumahId") REFERENCES "Rumah"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengecualianIuran" ADD CONSTRAINT "PengecualianIuran_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PengecualianIuran" ADD CONSTRAINT "PengecualianIuran_disetujuiOlehId_fkey" FOREIGN KEY ("disetujuiOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_jenisIuranId_fkey" FOREIGN KEY ("jenisIuranId") REFERENCES "JenisIuran"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_rumahId_fkey" FOREIGN KEY ("rumahId") REFERENCES "Rumah"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tagihan" ADD CONSTRAINT "Tagihan_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_rumahId_fkey" FOREIGN KEY ("rumahId") REFERENCES "Rumah"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_keluargaId_fkey" FOREIGN KEY ("keluargaId") REFERENCES "Keluarga"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Pembayaran" ADD CONSTRAINT "Pembayaran_diterimaOlehId_fkey" FOREIGN KEY ("diterimaOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlokasiPembayaran" ADD CONSTRAINT "AlokasiPembayaran_pembayaranId_fkey" FOREIGN KEY ("pembayaranId") REFERENCES "Pembayaran"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AlokasiPembayaran" ADD CONSTRAINT "AlokasiPembayaran_tagihanId_fkey" FOREIGN KEY ("tagihanId") REFERENCES "Tagihan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "KasTransaksi" ADD CONSTRAINT "KasTransaksi_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AturanKontribusi" ADD CONSTRAINT "AturanKontribusi_dariOrgUnitId_fkey" FOREIGN KEY ("dariOrgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AturanKontribusi" ADD CONSTRAINT "AturanKontribusi_keOrgUnitId_fkey" FOREIGN KEY ("keOrgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AturanKontribusi" ADD CONSTRAINT "AturanKontribusi_jenisIuranId_fkey" FOREIGN KEY ("jenisIuranId") REFERENCES "JenisIuran"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Setoran" ADD CONSTRAINT "Setoran_aturanKontribusiId_fkey" FOREIGN KEY ("aturanKontribusiId") REFERENCES "AturanKontribusi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportBatch" ADD CONSTRAINT "ImportBatch_dibuatOlehId_fkey" FOREIGN KEY ("dibuatOlehId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ImportRow" ADD CONSTRAINT "ImportRow_batchId_fkey" FOREIGN KEY ("batchId") REFERENCES "ImportBatch"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorId_fkey" FOREIGN KEY ("actorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_orgUnitId_fkey" FOREIGN KEY ("orgUnitId") REFERENCES "OrgUnit"("id") ON DELETE SET NULL ON UPDATE CASCADE;

