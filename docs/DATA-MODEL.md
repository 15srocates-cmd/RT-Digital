# DATA-MODEL.md — Model Data RT Digital

Dokumen ini menjelaskan entitas, relasi, constraint, dan aturan data. Draft skema Prisma ada di `prisma/schema.prisma`. Jika ada perbedaan, dokumen ini yang menjadi acuan konsep; skema boleh disempurnakan selama tidak melanggar keputusan di `DECISIONS.md`.

## 1. Gambaran relasi

```text
OrgUnit (Kota/Kecamatan/Kelurahan/RW/RT)
   │
   ├─ UserRole ── User
   ├─ Rumah ── Hunian ── Keluarga ── Warga
   ├─ JenisIuran
   │     ├─ NilaiIuranObjek
   │     ├─ PengecualianIuran
   │     └─ Tagihan ── AlokasiPembayaran ── Pembayaran
   ├─ KasTransaksi
   ├─ ImportBatch ── ImportRow
   └─ AuditLog
```

Relasi inti:

- Satu `OrgUnit` memiliki banyak `Rumah`.
- Satu `Rumah` memiliki banyak `Hunian`.
- Satu `Keluarga` memiliki banyak `Warga` dan banyak `Hunian` (satu aktif).
- `Hunian` menghubungkan `Rumah` dan `Keluarga`.
- `JenisIuran` menghasilkan banyak `Tagihan`.
- `Pembayaran` dialokasikan ke satu atau beberapa `Tagihan`.

## 2. Enum

```text
OrgType              KOTA | KECAMATAN | KELURAHAN | RW | RT
Role                 SUPER_ADMIN | ADMIN_KOTA | KETUA_RW | OPERATOR_KELURAHAN
                     KETUA_RT | SEKRETARIS_RT | BENDAHARA_RT | WARGA
StatusHuni           TETAP | SEMENTARA | KOSONG | CAMPURAN
JenisDomisili        TETAP | SEMENTARA
StatusHunian         AKTIF | SELESAI
StatusWilayah        DALAM_WILAYAH | LUAR_WILAYAH | PERLU_VERIFIKASI
StatusData           LENGKAP | SEBAGIAN
JenisKelamin         L | P
ObjekIuran           RUMAH | KK | JIWA | SUKARELA
MetodeHitung         TETAP | PER_OBJEK | PERSENTASE | MANUAL
DasarPersentase      TAGIHAN_DITETAPKAN | PEMBAYARAN_DITERIMA
                     TOTAL_PENERIMAAN | JENIS_TERTENTU
PeriodeIuran         BULANAN | TRIWULAN | TAHUNAN | INSIDENTAL
StatusTagihan        DRAFT | TERBIT | SEBAGIAN | LUNAS | BATAL
MetodePembayaran     TUNAI | TRANSFER | QRIS
JenisKas             MASUK | KELUAR
MetodeKontribusi     TETAP | PERSENTASE
StatusSetoran        DRAFT | DIKIRIM | TERVERIFIKASI
JenisImport          RUMAH | KK
StatusImport         DRAFT | VALIDASI | SIAP_KOMIT | SELESAI | GAGAL
StatusBarisImport    VALID | TIDAK_VALID | DIKOMIT
KategoriBerita       PENGUMUMAN | KEGIATAN | KEAMANAN | UMUM
StatusBerita         DRAFT | TERBIT | ARSIP
JenisLayanan         SURAT_PENGANTAR | KETERANGAN_DOMISILI | PENGADUAN | LAINNYA
StatusLayanan        MENUNGGU | DIPROSES | SELESAI | DITOLAK
```

## 3. Entitas

### 3.1 OrgUnit

Unit organisasi hierarkis.

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `type` | OrgType | Kota sampai RT |
| `parentId` | String? | Null untuk root |
| `kode` | String | Kode wilayah lokal; unik dalam parent |
| `nama` | String | Nama unit |
| `path` | String | Materialized path, mis. `/kota/kec/kel/rw/rt` |
| `alamat` | String? | Opsional |
| `aktif` | Boolean | Default true |

Constraint:

- `@@unique([parentId, kode])`.
- `@@index([path])`.
- Aplikasi wajib memvalidasi kode root karena `parentId` null.

Catatan:

- Kode wilayah resmi Kemendagri/BPS dapat disimpan di `kode` atau field tambahan. Untuk pilot, `kode` RT menggunakan nomor yang ada.
- `path` dipakai untuk query subtree, mis. semua RT di bawah RW.

### 3.2 User dan UserRole

`User`:

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `nama` | String | Wajib |
| `email` | String? | Unik jika diisi |
| `noHp` | String? | Unik jika diisi |
| `passwordHash` | String | bcrypt |
| `keluargaId` | String? | Relasi opsional ke `Keluarga` untuk akun `WARGA` (ditautkan oleh pengurus RT) |
| `aktif` | Boolean | Default true |

`UserRole`:

| Field | Tipe | Aturan |
|---|---|---|
| `userId` | String | Relasi ke User |
| `orgUnitId` | String | Relasi ke OrgUnit |
| `role` | Role | Peran |
| `mulai` | DateTime | Default now |
| `selesai` | DateTime? | Null = masih aktif |
| `aktif` | Boolean | Default true |

Constraint:

- `@@unique([userId, orgUnitId, role])`.
- Satu pengguna boleh punya beberapa peran di organisasi berbeda.
- Role dengan `selesai` di masa lalu tidak boleh memberi akses.

Aturan otorisasi:

- Peran RT hanya untuk RT tersebut.
- Peran RW mencakup RW dan RT di bawahnya.
- `SUPER_ADMIN` dapat mengakses semua.
- Setiap query data operasional harus menyertakan filter organisasi.

### 3.3 Rumah

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `orgUnitId` | String | RT pemilik data |
| `kode` | String | Wajib; unik per RT |
| `alamat` | String | Wajib |
| `jalan` | String? | Untuk pencarian |
| `nomor` | String? | Untuk pencarian |
| `statusHuni` | StatusHuni | Cache, default KOSONG |
| `pemilikNama` | String? | Pemilik bisa luar RT |
| `pemilikKontak` | String? | Kontak pemilik |
| `pemilikWargaId` | String? | Jika pemilik juga warga |
| `catatan` | String? | Catatan khusus |
| `aktif` | Boolean | Arsip, bukan hapus |

Constraint:

- `@@unique([orgUnitId, kode])`.
- `@@index([statusHuni])`.
- `statusHuni` dihitung ulang oleh service setelah hunian berubah.

Aturan status:

- Tidak ada hunian `AKTIF` → `KOSONG`.
- Hanya `TETAP` → `TETAP`.
- Hanya `SEMENTARA` → `SEMENTARA`.
- Ada `TETAP` dan `SEMENTARA` → `CAMPURAN`.

### 3.4 Keluarga

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `orgUnitId` | String? | RT target; null saat staging |
| `noKK` | String? | Unik jika diisi |
| `namaKepalaKeluarga` | String? | Cache untuk tampilan; sumber utama tetap `Warga` dengan hubungan Kepala Keluarga |
| `alamatKK` | String? | Alamat pada KK, bukan rumah yang ditempati |
| `rtAsal` | String? | RT pada KK |
| `rwAsal` | String? | RW pada KK |
| `kelurahanAsal` | String? | Jika diketahui |
| `statusWilayah` | StatusWilayah | Default PERLU_VERIFIKASI |
| `statusData` | StatusData | Default SEBAGIAN |
| `catatan` | String? | Catatan verifikasi |

Aturan:

- KK boleh belum tertaut ke rumah.
- `noKK` unik jika diisi; duplikat harus ditolak atau digabung dengan audit.
- `alamatKK` tidak boleh dianggap sebagai alamat rumah.
- Setelah ditautkan ke rumah di RT target, `statusWilayah` menjadi `DALAM_WILAYAH`.
- KK dengan alamat luar tetapi tinggal di RT target tetap sah sebagai penghuni sementara.
- `statusData` menjadi `LENGKAP` jika semua field wajib dan NIK kepala keluarga terisi; aturan rinci ada di service.
- `namaKepalaKeluarga` adalah cache untuk daftar dan pratinjau. Sumber utama tetap `Warga` dengan `hubunganKeluarga` bernilai kepala keluarga. Cache diperbarui saat anggota ditambah, diubah, atau dihapus.

### 3.5 Warga

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `keluargaId` | String | Wajib |
| `nik` | String? | Unik jika diisi |
| `nama` | String | Wajib |
| `jenisKelamin` | JenisKelamin? | Boleh kosong saat impor |
| `tempatLahir` | String? | |
| `tanggalLahir` | DateTime? | Simpan UTC |
| `agama` | String? | Normalisasi |
| `pendidikan` | String? | Normalisasi |
| `pekerjaan` | String? | Normalisasi |
| `kewarganegaraan` | String | Default WNI |
| `hubunganKeluarga` | String? | Kepala Keluarga, Istri, Anak, dll. |
| `tempatAsal` | String? | Dari kolom “Tempat asal”; bukan alamat rumah |
| `noHp` | String? | Opsional |
| `statusData` | StatusData | Default SEBAGIAN |

Constraint:

- `@@index([keluargaId])`.
- `@@index([nama])`.
- `nik` unik jika terisi.
- Tidak ada `Warga` tanpa `Keluarga`.

Catatan:

- Kepala keluarga ditentukan dari `hubunganKeluarga` (case-insensitive) bernilai `KEPALA KELUARGA` atau `KK`.
- Jika ada lebih dari satu kepala keluarga dalam satu KK, impor menandai peringatan.

### 3.6 Hunian

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `rumahId` | String | Wajib |
| `keluargaId` | String | Wajib |
| `jenisDomisili` | JenisDomisili | TETAP atau SEMENTARA |
| `mulai` | DateTime | Wajib |
| `selesai` | DateTime? | Null jika aktif |
| `status` | StatusHunian | AKTIF atau SELESAI |
| `catatan` | String? | |

Constraint:

- `@@index([rumahId, status])`.
- `@@index([keluargaId, status])`.
- Satu KK maksimal satu hunian `AKTIF`.

Partial unique index PostgreSQL:

```sql
CREATE UNIQUE INDEX hunian_satu_aktif_per_keluarga
ON "Hunian" ("keluargaId")
WHERE "status" = 'AKTIF';
```

Aturan:

- Mutasi keluar: set `selesai`, `status = SELESAI`, lalu hitung ulang status rumah.
- Mutasi masuk: buat hunian baru; jangan mengubah hunian lama.
- Satu rumah boleh memiliki banyak hunian aktif.
- Satu KK yang pindah RT tetap menyimpan riwayat hunian lama.

### 3.7 JenisIuran

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `orgUnitId` | String | RT/RW pemilik aturan |
| `nama` | String | Mis. Keamanan, Kebersihan |
| `objek` | ObjekIuran | Rumah/KK/jiwa/sukarela |
| `metodeHitung` | MetodeHitung | Tetap/per objek/persentase/manual |
| `nominalDefault` | Int? | Rupiah |
| `persentase` | Decimal(5,2)? | 0–100 |
| `dasarPersentase` | DasarPersentase? | Wajib jika metode PERSENTASE |
| `jenisDasarId` | String? | Wajib jika dasar JENIS_TERTENTU |
| `periode` | PeriodeIuran | Bulanan/triwulan/tahunan/insidental |
| `aktifDari` | DateTime | Wajib |
| `aktifSampai` | DateTime? | Null = berlaku terus |
| `catatan` | String? | |

Constraint:

- `@@unique([orgUnitId, nama, aktifDari])`.
- Aturan tidak boleh diubah retroaktif; buat versi baru.
- Tagihan menyimpan snapshot aturan.

### 3.8 NilaiIuranObjek

Override nominal untuk rumah atau KK tertentu.

| Field | Tipe | Aturan |
|---|---|---|
| `jenisIuranId` | String | Wajib |
| `rumahId` | String? | Salah satu dari rumah/keluarga |
| `keluargaId` | String? | Salah satu dari rumah/keluarga |
| `nominal` | Int | Rupiah |

Aturan:

- Tepat satu dari `rumahId` atau `keluargaId` harus terisi.
- Jika tidak ada override, gunakan `nominalDefault`.
- Override harus berada dalam periode aturan.

### 3.9 PengecualianIuran

| Field | Tipe | Aturan |
|---|---|---|
| `jenisIuranId` | String | Wajib |
| `rumahId` | String? | Salah satu objek |
| `keluargaId` | String? | Salah satu objek |
| `alasan` | String | Wajib |
| `mulai` | DateTime | Wajib |
| `selesai` | DateTime? | Null = sampai dicabut |
| `disetujuiOlehId` | String? | Pengurus yang menyetujui |

Aturan:

- Tepat satu objek.
- Pengecualian aktif membuat tagihan tidak dibuat atau tagihan berstatus `BEBAS`.
- Jangan mencampur `BEBAS` dengan `TUNGGAKAN` di laporan.
- Pengecualian harus bisa dicabut dan memiliki audit.

### 3.10 Tagihan

| Field | Tipe | Aturan |
|---|---|---|
| `jenisIuranId` | String | Wajib |
| `periode` | String | Mis. `2026-01` atau `2026` |
| `objekKey` | String | `RUMAH:<id>` atau `KK:<id>` |
| `rumahId` | String? | Objek rumah |
| `keluargaId` | String? | Objek KK |
| `nominal` | Int | Hasil perhitungan |
| `status` | StatusTagihan | DRAFT/TERBIT/SEBAGIAN/LUNAS/BATAL |
| `jatuhTempo` | DateTime? | |
| `aturanSnapshot` | Json? | Salinan aturan saat dibuat |

Constraint:

- `@@unique([jenisIuranId, periode, objekKey])`.
- `@@index([status, jatuhTempo])`.
- `@@index([rumahId, periode])`.
- `@@index([keluargaId, periode])`.

Aturan:

- Tagihan `DRAFT` boleh diubah; setelah `TERBIT`, perubahan nominal harus lewat pembatalan dan penerbitan ulang dengan audit.
- `objekKey` mencegah tagihan ganda untuk objek dan periode yang sama.
- Tagihan yang dibebaskan tidak dibuat, atau dibuat dengan status khusus `BEBAS` bila skema diperluas. Untuk MVP, tidak membuat tagihan adalah pilihan yang lebih sederhana.
- Pembayaran sebagian mengubah status menjadi `SEBAGIAN`.

### 3.11 Pembayaran dan AlokasiPembayaran

`Pembayaran`:

| Field | Tipe | Aturan |
|---|---|---|
| `rumahId` | String? | Salah satu objek |
| `keluargaId` | String? | Salah satu objek |
| `tanggal` | DateTime | Wajib |
| `total` | Int | Rupiah |
| `metode` | MetodePembayaran | Tunai/transfer/QRIS |
| `buktiUrl` | String? | Bukti transfer |
| `diterimaOlehId` | String? | Bendahara |
| `catatan` | String? | |

`AlokasiPembayaran`:

| Field | Tipe | Aturan |
|---|---|---|
| `pembayaranId` | String | Wajib |
| `tagihanId` | String | Wajib |
| `nominal` | Int | Bagian pembayaran untuk tagihan |

Constraint:

- `@@unique([pembayaranId, tagihanId])`.
- Total alokasi tidak boleh melebihi `Pembayaran.total`.
- Total alokasi per tagihan tidak boleh melebihi sisa tagihan.

Aturan:

- Pembayaran dapat mencakup beberapa tagihan.
- Pembayaran tunai langsung membuat `KasTransaksi` masuk.
- Pembayaran transfer baru dianggap masuk setelah diverifikasi.
- Jangan mencatat pemasukan dua kali dari `Pembayaran` dan `KasTransaksi`; service harus menjaga konsistensi.

### 3.12 KasTransaksi

| Field | Tipe | Aturan |
|---|---|---|
| `orgUnitId` | String | RT/RW |
| `tanggal` | DateTime | Wajib |
| `jenis` | JenisKas | MASUK/KELUAR |
| `kategori` | String | Mis. Iuran, Konsumsi, Perbaikan |
| `nominal` | Int | Rupiah |
| `deskripsi` | String | Wajib |
| `referensi` | String? | ID pembayaran/tagihan |

Aturan:

- Saldo dihitung dari total masuk dikurangi keluar.
- Jurnal kas tidak boleh dihapus; koreksi lewat transaksi pembalik.
- Laporan bulanan menutup periode; transaksi lama tidak boleh diubah tanpa audit.

### 3.13 AturanKontribusi dan Setoran

`AturanKontribusi`:

| Field | Tipe | Aturan |
|---|---|---|
| `dariOrgUnitId` | String | RT |
| `keOrgUnitId` | String | RW |
| `jenisIuranId` | String? | Jika terkait jenis tertentu |
| `metode` | MetodeKontribusi | TETAP/PERSENTASE |
| `nilai` | Decimal(12,2) | Nominal atau persentase |
| `dasarPersentase` | DasarPersentase? | Wajib untuk persentase |
| `periodeMulai` | DateTime | Wajib |
| `periodeSelesai` | DateTime? | Null = berlaku terus |
| `aktif` | Boolean | Default true |

`Setoran`:

| Field | Tipe | Aturan |
|---|---|---|
| `aturanKontribusiId` | String | Wajib |
| `periode` | String | Mis. `2026-01` |
| `nominal` | Int | Rupiah |
| `tanggal` | DateTime? | Tanggal setor |
| `buktiUrl` | String? | Bukti transfer |
| `status` | StatusSetoran | DRAFT/DIKIRIM/TERVERIFIKASI |

Constraint:

- `@@unique([aturanKontribusiId, periode])`.

Aturan:

- Persentase dihitung dari dasar yang dipilih.
- Jika dasar `PEMBAYARAN_DITERIMA`, setoran baru final setelah periode ditutup.
- Perubahan aturan tidak mengubah setoran periode lalu.

### 3.14 ImportBatch dan ImportRow

`ImportBatch`:

| Field | Tipe | Aturan |
|---|---|---|
| `orgUnitId` | String | RT target |
| `jenis` | JenisImport | RUMAH/KK |
| `namaFile` | String | Nama file asli |
| `status` | StatusImport | DRAFT→VALIDASI→SIAP_KOMIT→SELESAI |
| `totalBaris` | Int | |
| `berhasil` | Int | |
| `gagal` | Int | |
| `dibuatOlehId` | String? | |

`ImportRow`:

| Field | Tipe | Aturan |
|---|---|---|
| `batchId` | String | Wajib |
| `nomorBaris` | Int | Nomor baris Excel |
| `data` | Json | Data mentah yang sudah dinormalisasi |
| `status` | StatusBarisImport | VALID/TIDAK_VALID/DIKOMIT |
| `pesan` | String? | Alasan gagal |
| `targetId` | String? | ID entitas hasil komit |

Aturan:

- Impor tidak langsung menulis ke `Rumah`/`Keluarga` sebelum komit.
- File asli dihapus setelah komit atau pembatalan.
- Batch menyimpan ringkasan untuk audit.

### 3.15 AuditLog

| Field | Tipe | Aturan |
|---|---|---|
| `actorId` | String? | User |
| `orgUnitId` | String? | Organisasi |
| `aksi` | String | CREATE/UPDATE/DELETE/IMPORT/PAYMENT |
| `entitas` | String | Nama tabel/model |
| `entitasId` | String? | ID objek |
| `sebelum` | Json? | Data sebelum, sudah dimask |
| `sesudah` | Json? | Data sesudah, sudah dimask |
| `ip` | String? | Alamat klien |

Aturan:

- Jangan menyimpan NIK lengkap di audit; gunakan masking.
- Audit tidak boleh dihapus pengguna biasa.
- Catat perubahan role dan konfigurasi iuran.

### 3.16 Berita

Pengumuman dan berita resmi dari pengurus RT/RW untuk warga.

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `orgUnitId` | String | Unit organisasi pembuat berita |
| `judul` | String | Wajib |
| `ringkasan` | String? | Ringkasan singkat untuk daftar |
| `isi` | String | Isi berita lengkap |
| `kategori` | KategoriBerita | PENGUMUMAN/KEGIATAN/KEAMANAN/UMUM |
| `status` | StatusBerita | DRAFT/TERBIT/ARSIP |
| `dipublikasiPada` | DateTime? | Waktu terbit (UTC) |
| `penulisId` | String? | User pengurus pembuat |

Aturan:

- Warga hanya boleh membaca berita berstatus `TERBIT` di wilayah organisasinya.
- Hanya `SUPER_ADMIN`, `KETUA_RT`, dan `SEKRETARIS_RT` yang boleh membuat/mengubah berita.

### 3.17 PermohonanLayanan

Pengajuan layanan dasar dari warga (surat pengantar, keterangan domisili, pengaduan, dll.).

| Field | Tipe | Aturan |
|---|---|---|
| `id` | String | cuid |
| `orgUnitId` | String | RT tujuan layanan |
| `pemohonId` | String | User pemohon |
| `jenis` | JenisLayanan | SURAT_PENGANTAR/KETERANGAN_DOMISILI/PENGADUAN/LAINNYA |
| `judul` | String | Wajib |
| `keterangan` | String | Detail keperluan/keluhan |
| `status` | StatusLayanan | MENUNGGU/DIPROSES/SELESAI/DITOLAK |
| `catatanPengurus` | String? | Tanggapan pengurus RT |
| `diprosesOlehId` | String? | Pengurus yang memproses |
| `diprosesPada` | DateTime? | Waktu terakhir diproses |

Aturan:

- Warga hanya boleh melihat dan mengajukan permohonan atas namanya sendiri (`pemohonId = user.id`).
- Pengurus RT (`SUPER_ADMIN`, `KETUA_RT`, `SEKRETARIS_RT`) dapat melihat dan memperbarui status permohonan dalam cakupan `OrgUnit`-nya.
- Jangan meminta atau menulis NIK di URL/log.

## 4. Aturan perhitungan iuran

### 4.1 Menentukan objek

- `RUMAH`: semua rumah aktif di RT, kecuali yang dikecualikan.
- `KK`: semua KK yang punya hunian aktif di RT, kecuali yang dikecualikan.
- `JIWA`: semua warga pada KK yang punya hunian aktif, kecuali dikecualikan.
- `SUKARELA`: tidak membuat tagihan otomatis; dicatat manual.

### 4.2 Nominal

- `TETAP`: gunakan `nominalDefault`.
- `PER_OBJEK`: gunakan `NilaiIuranObjek` jika ada; jika tidak, `nominalDefault`.
- `PERSENTASE`:
  - `TAGIHAN_DITETAPKAN`: persentase × total tagihan dasar.
  - `PEMBAYARAN_DITERIMA`: persentase × total pembayaran diterima.
  - `TOTAL_PENERIMAAN`: persentase × total penerimaan RT.
  - `JENIS_TERTENTU`: persentase × tagihan/pembayaran jenis iuran yang dipilih.
- `MANUAL`: nominal diisi saat pratinjau tagihan.

### 4.3 Pengecualian

- Pengecualian berlaku jika tanggal periode berada di antara `mulai` dan `selesai`.
- Rumah/KK yang dikecualikan tidak masuk daftar tagihan.
- Laporan harus memisahkan `BEBAS` dari `TUNGGAKAN`.
- Pengecualian harus punya alasan dan penyetuju.

### 4.4 Snapshot

Saat tagihan diterbitkan, simpan:

- nama dan ID jenis iuran;
- metode hitung;
- nominal default/override;
- persentase dan dasar;
- masa berlaku aturan;
- pengecualian yang diterapkan.

Tujuannya agar laporan historis tetap benar meskipun aturan berubah.

## 5. Validasi lintas entitas

Selain validasi field, service wajib memeriksa:

- `JenisIuran` hanya boleh menagih objek yang berada di organisasi pemilik atau turunannya.
- `Tagihan` harus memiliki `jenisIuran`, objek rumah/KK, dan organisasi yang konsisten.
- Semua `AlokasiPembayaran` dalam satu `Pembayaran` harus berasal dari RT yang sama.
- Pembayaran tidak boleh mengalokasikan lebih dari sisa tagihan.
- `AturanKontribusi` hanya boleh menghubungkan RT ke RW induknya, bukan ke RW lain.
- `PengecualianIuran` dan `NilaiIuranObjek` harus merujuk objek dalam cakupan jenis iuran.
- Satu KK hanya boleh punya satu hunian `AKTIF`; validasi ini juga dijaga partial unique index.
- `Keluarga` yang sudah ditautkan ke rumah di RT A tidak boleh punya hunian aktif di RT B secara bersamaan.
- `ImportBatch` hanya boleh menulis ke organisasi yang sesuai dengan peran pengguna.
- Semua perubahan yang melewati aturan ini harus ditolak dengan pesan yang jelas, bukan diam-diam dikoreksi.

## 6. Constraint database yang disarankan

Selain constraint Prisma:

```sql
-- Satu KK maksimal satu hunian aktif
CREATE UNIQUE INDEX hunian_satu_aktif_per_keluarga
ON "Hunian" ("keluargaId")
WHERE "status" = 'AKTIF';

-- Tepat satu objek untuk nilai iuran
ALTER TABLE "NilaiIuranObjek"
ADD CONSTRAINT chk_nilai_satu_objek
CHECK ((("rumahId" IS NOT NULL)::int + ("keluargaId" IS NOT NULL)::int) = 1);

-- Tepat satu objek untuk pengecualian
ALTER TABLE "PengecualianIuran"
ADD CONSTRAINT chk_pengecualian_satu_objek
CHECK ((("rumahId" IS NOT NULL)::int + ("keluargaId" IS NOT NULL)::int) = 1);

-- Tagihan harus punya minimal satu objek
ALTER TABLE "Tagihan"
ADD CONSTRAINT chk_tagihan_objek
CHECK ("rumahId" IS NOT NULL OR "keluargaId" IS NOT NULL);

-- Pembayaran harus punya minimal satu objek
ALTER TABLE "Pembayaran"
ADD CONSTRAINT chk_pembayaran_objek
CHECK ("rumahId" IS NOT NULL OR "keluargaId" IS NOT NULL);
```

Tambahkan constraint ini lewat migrasi SQL manual setelah migrasi awal Prisma.

## 7. Index dan performa

Untuk skala puluhan RT, performa bukan masalah utama, tetapi index berikut penting:

- `OrgUnit(path)` untuk subtree.
- `Rumah(orgUnitId, kode)` unik.
- `Hunian(rumahId, status)` dan `Hunian(keluargaId, status)`.
- `Tagihan(status, jatuhTempo)`.
- `Tagihan(rumahId, periode)` dan `Tagihan(keluargaId, periode)`.
- `KasTransaksi(orgUnitId, tanggal)`.
- `AuditLog(orgUnitId, createdAt)`.

## 8. Aturan privasi data

- NIK dan nomor KK adalah data pribadi.
- Tampilkan NIK tersamar di daftar dan ekspor default.
- Hanya pengurus berwenang yang boleh melihat NIK lengkap.
- Jangan menyimpan NIK di log, pesan error, atau URL.
- Untuk produksi, pertimbangkan:
  - enkripsi NIK di application layer;
  - hash NIK untuk pencarian;
  - pemisahan akses database.
- Backup harus terenkripsi dan dibatasi.
- File impor asli dihapus setelah komit.

## 9. Contoh data

Contoh relasi:

```text
Rumah R-001 (RT 005/RW 009)
├─ Hunian aktif 2023–sekarang: KK-001, TETAP
├─ Riwayat 2019–2023: KK-099, SEMENTARA
├─ Pemilik: Bapak Contoh (bukan penghuni)
└─ Tagihan 2026-01: Keamanan Rp20.000, LUNAS
```

Dengan model ini:

- Rumah tetap ada meskipun penghuni berganti.
- KK luar wilayah dapat menjadi penghuni sementara.
- Iuran bisa melekat ke rumah atau KK.
- Riwayat dan laporan tidak hilang.