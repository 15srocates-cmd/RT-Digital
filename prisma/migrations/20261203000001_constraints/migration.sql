-- Constraint tambahan untuk RT Digital.
-- Jalankan setelah migrasi awal Prisma, atau masukkan ke migrasi SQL manual.
-- Lihat docs/DATA-MODEL.md bagian "Constraint database yang disarankan".

-- Satu KK maksimal satu hunian aktif.
CREATE UNIQUE INDEX IF NOT EXISTS hunian_satu_aktif_per_keluarga
ON "Hunian" ("keluargaId")
WHERE "status" = 'AKTIF';

-- Nilai iuran khusus harus merujuk tepat satu objek: rumah atau KK.
ALTER TABLE "NilaiIuranObjek"
DROP CONSTRAINT IF EXISTS chk_nilai_satu_objek;
ALTER TABLE "NilaiIuranObjek"
ADD CONSTRAINT chk_nilai_satu_objek
CHECK ((("rumahId" IS NOT NULL)::int + ("keluargaId" IS NOT NULL)::int) = 1);

-- Pengecualian harus merujuk tepat satu objek: rumah atau KK.
ALTER TABLE "PengecualianIuran"
DROP CONSTRAINT IF EXISTS chk_pengecualian_satu_objek;
ALTER TABLE "PengecualianIuran"
ADD CONSTRAINT chk_pengecualian_satu_objek
CHECK ((("rumahId" IS NOT NULL)::int + ("keluargaId" IS NOT NULL)::int) = 1);

-- Tagihan harus punya minimal satu objek.
ALTER TABLE "Tagihan"
DROP CONSTRAINT IF EXISTS chk_tagihan_objek;
ALTER TABLE "Tagihan"
ADD CONSTRAINT chk_tagihan_objek
CHECK ("rumahId" IS NOT NULL OR "keluargaId" IS NOT NULL);

-- Pembayaran harus punya minimal satu objek.
ALTER TABLE "Pembayaran"
DROP CONSTRAINT IF EXISTS chk_pembayaran_objek;
ALTER TABLE "Pembayaran"
ADD CONSTRAINT chk_pembayaran_objek
CHECK ("rumahId" IS NOT NULL OR "keluargaId" IS NOT NULL);
