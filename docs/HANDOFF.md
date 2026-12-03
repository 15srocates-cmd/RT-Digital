# HANDOFF.md — Spesifikasi Utama RT Digital

## 1. Ringkasan

RT Digital adalah aplikasi web untuk pengelolaan data dan kegiatan Rukun Tetangga. Data rumah menjadi akar pendataan; Kartu Keluarga (KK) dan warga menempel pada rumah melalui riwayat hunian. Iuran dikelola sesuai kesepakatan masing-masing RT, bukan aturan global.

Aplikasi dirancang bertingkat agar nantinya dapat diintegrasikan dengan RW, kelurahan, kecamatan, dan kota tanpa membangun ulang:

```text
Kota → Kecamatan → Kelurahan → RW → RT
```

Pilot pertama: **RT 005/RW 009, Kelurahan Babakan, Kecamatan Cibeureum, Kota Sukabumi**, dengan data awal puluhan KK.

## 2. Masalah yang diselesaikan

- Data rumah dan KK terpisah di Excel, tanpa kunci penghubung.
- NIK dan nomor KK sering tidak lengkap.
- Status rumah kosong, dihuni tetap, dan dihuni sementara tidak tercatat rapi.
- Iuran berbeda-beda per RT: per rumah, per KK, nominal berbeda, persentase, atau dibebaskan.
- Penghuni sementara (sewa/kontrak) sering memiliki KK di luar RT.
- Rekap ke RW/kelurahan masih manual.

## 3. Tujuan MVP

1. Mendata rumah dan menghubungkannya dengan KK/warga yang sudah ada.
2. Mengetahui status hunian setiap rumah.
3. Mengelola iuran sesuai aturan masing-masing RT.
4. Menyediakan laporan kas dan tunggakan yang dapat dipercaya.
5. Menyimpan jejak audit perubahan data penting.
6. Menyiapkan struktur organisasi yang siap dinaikkan ke RW/kelurahan.

## 4. Prinsip desain

- **Rumah sebagai akar data.** Rumah punya identitas tetap; penghuni bisa berganti.
- **Riwayat, bukan timpa.** Perpindahan penghuni menutup hunian lama, bukan menghapus data.
- **KK tidak harus satu rumah, rumah tidak harus satu KK.**
- **Domisili ditentukan oleh rumah yang ditempati**, bukan alamat di KK.
- **Iuran adalah konfigurasi.** Tidak ada nominal atau rumus global di kode.
- **NIK opsional saat impor.** Data yang belum lengkap tetap bisa digunakan.
- **Satu platform hierarkis.** Semua data ter-scope ke `OrgUnit`.
- **Mobile-first.** Pengurus RT bekerja dari HP; form harus nyaman di layar kecil.
- **Data minimization.** Tampilkan dan ekspor data pribadi seperlunya.

## 5. Aktor dan peran

| Peran | Cakupan | Hak utama |
|---|---|---|
| `SUPER_ADMIN` | Platform | Kelola organisasi, pengguna, konfigurasi sistem |
| `KETUA_RT` | Satu RT | Semua data RT, approve iuran, kelola pengurus |
| `SEKRETARIS_RT` | Satu RT | Rumah, KK/warga, impor, pengumuman |
| `BENDAHARA_RT` | Satu RT | Jenis iuran, tagihan, pembayaran, kas, laporan |
| `WARGA` | Keluarga sendiri | Login, dashboard ringkas, baca berita/pengumuman RT, ajukan & pantau layanan warga dasar (Fase 1), data keluarga sendiri (Fase 2), tagihan sendiri (Fase 4); akun dibuatkan pengurus RT |
| `KETUA_RW` | RW dan RT di bawahnya | Rekap, verifikasi, pengumuman RW (fase lanjut) |
| `OPERATOR_KELURAHAN` | Kelurahan | Verifikasi dan layanan tingkat kelurahan (fase lanjut) |
| `ADMIN_KOTA` | Kota | Dashboard agregat dan integrasi (fase lanjut) |

Aturan otorisasi:

- Peran RT hanya berlaku untuk `orgUnitId` RT tersebut.
- Peran RW berlaku untuk RW dan semua RT di bawahnya.
- Setiap query data warga, rumah, iuran, dan kas wajib dibatasi organisasi.
- Hak akses diperiksa di server, bukan hanya di UI.

## 6. Lingkup MVP (Fase 1–5)

### Fase 1 — Fondasi

- Scaffold Next.js 16.5, TypeScript, Tailwind, Prisma, PostgreSQL.
- Skema database awal dan migrasi.
- Auth: login, logout, sesi JWT HttpOnly, password bcrypt.
- `OrgUnit` hierarkis dan seed wilayah pilot.
- Role dan guard otorisasi.
- Layout dasar dan navigasi.

### Fase 2 — Rumah dan KK

- Daftar rumah, pencarian, filter status.
- Form tambah rumah: kode wajib, alamat, status, pemilik, catatan.
- Detail rumah: penghuni aktif, riwayat, pemilik.
- Daftar KK dan warga.
- Form tambah KK/warga manual.
- Penautan KK ke rumah: dari detail rumah atau detail KK.
- Status hunian otomatis: tetap, sementara, kosong, campuran.
- Mutasi keluar/masuk dengan riwayat.
- Antrean KK belum tertaut.

### Fase 3 — Impor Excel

- Unggah Excel KK.
- Parsing dan mapping kolom.
- Pratinjau per KK.
- Validasi: KK ganda, NIK ganda, NIK kosong, tanggal, jenis kelamin.
- Antrean data tidak cocok.
- Komit ke database dengan batch dan audit.
- Dukungan status luar wilayah.

### Fase 4 — Iuran dan kas

- Pengaturan jenis iuran per RT.
- Basis tagihan: rumah, KK, jiwa, sukarela.
- Metode: nominal tetap, nominal per objek, persentase, manual.
- Pengecualian dengan alasan dan masa berlaku.
- Pratinjau dan penerbitan tagihan per periode.
- Pembayaran tunai/transfer, alokasi ke tagihan.
- Kas masuk/keluar.
- Laporan penerimaan, tunggakan, pengecualian, saldo.
- Kontribusi RT ke RW: tetap atau persentase.

### Fase 5 — Dashboard dan audit

- Dashboard RT: jumlah rumah, KK, jiwa, status hunian, tunggakan, saldo kas.
- Audit log perubahan data penting.
- Ekspor laporan terbatas.
- Pengujian alur utama dan hardening.

## 7. Non-goals MVP

- Surat pengantar dan PDF resmi.
- Dashboard RW, kelurahan, kecamatan, kota.
- Payment gateway/QRIS otomatis.
- WhatsApp gateway.
- Portal publik warga.
- Aplikasi mobile native.
- Integrasi langsung SIAK/Prodeskel.
- Tanda tangan elektronik.

Fitur tersebut masuk fase lanjutan setelah data dan iuran stabil.

## 8. Alur utama

### 8.1 Tambah rumah dan tautkan KK

1. Pengurus membuka **Rumah → Tambah Rumah**.
2. Mengisi kode rumah (wajib, unik per RT), alamat, status awal, pemilik, catatan.
3. Jika rumah tidak kosong, mencari KK yang sudah diimpor.
4. Memilih status domisili: tetap atau sementara.
5. Mengisi tanggal mulai tinggal.
6. Dapat menambahkan lebih dari satu KK.
7. Menyimpan; status rumah dihitung ulang.
8. KK berubah dari “belum tertaut” menjadi penghuni aktif.

### 8.2 Impor KK

1. Unggah file Excel.
2. Sistem membaca baris, mengelompokkan per KK, dan menampilkan pratinjau.
3. Baris dengan NIK kosong tetap boleh masuk dengan status data sebagian.
4. KK yang tidak punya rumah masuk antrean “belum tertaut”.
5. Pengurus menautkan satu per satu, atau membuat rumah baru dari antrean.
6. Komit membuat `ImportBatch` dan `AuditLog`.

### 8.3 Pindah penghuni

1. Buka detail rumah atau KK.
2. Pilih **Pindah keluar** atau **Tautkan ke rumah lain**.
3. Hunian lama ditutup dengan tanggal selesai.
4. Hunian baru dibuat di rumah tujuan.
5. Status kedua rumah dihitung ulang.
6. Riwayat tetap tersimpan.

### 8.4 Iuran

1. Bendahara membuat jenis iuran, misalnya Keamanan.
2. Memilih objek: rumah, KK, jiwa, atau sukarela.
3. Memilih metode: nominal tetap, nominal per objek, persentase, manual.
4. Mengatur pengecualian, misalnya rumah kosong bebas kebersihan.
5. Membuat tagihan periode dengan pratinjau.
6. Menerbitkan tagihan.
7. Mencatat pembayaran dan mengalokasikannya.
8. Mencetak kuitansi dan melihat laporan.

## 9. Aturan domain

### 9.1 Organisasi dan tenancy

- Setiap `OrgUnit` punya `type`, `parentId`, `kode`, `nama`, dan `path`.
- `path` menyimpan jalur hierarki untuk query subtree.
- Semua data operasional terikat ke `OrgUnit` RT atau RW.
- Satu instalasi dapat menampung banyak RT sejak awal, meskipun pilot hanya satu RT.

### 9.2 Rumah

- `kode` wajib, unik dalam satu RT. Gunakan penomoran yang sudah ada.
- `alamat` wajib diisi; `jalan` dan `nomor` opsional untuk pencarian.
- `statusHuni` adalah nilai turunan: `KOSONG`, `TETAP`, `SEMENTARA`, `CAMPURAN`.
- Status dihitung dari hunian aktif:
  - tidak ada hunian aktif → `KOSONG`;
  - hanya hunian tetap → `TETAP`;
  - hanya hunian sementara → `SEMENTARA`;
  - ada keduanya → `CAMPURAN`.
- Pemilik rumah disimpan terpisah dari penghuni. Pemilik bisa warga RT atau luar RT.
- Rumah tidak dihapus jika sudah punya riwayat; gunakan `aktif = false`.

### 9.3 KK, warga, dan hunian

- `Keluarga.noKK` unik jika diisi; boleh kosong untuk data manual yang belum lengkap.
- `Warga.nik` unik jika diisi; boleh kosong.
- Satu KK maksimal punya satu hunian aktif. Aturan ini ditegakkan di service dan partial unique index PostgreSQL.
- Satu rumah boleh punya banyak hunian aktif.
- `Hunian.jenisDomisili`: `TETAP` atau `SEMENTARA`.
- `Keluarga.alamatKK` menyimpan alamat asal di KK, terpisah dari `Hunian.rumahId`.
- KK dengan alamat di luar RT tetap bisa menjadi penghuni; status wilayahnya berubah setelah ditautkan.
- `statusWilayah`: `DALAM_WILAYAH`, `LUAR_WILAYAH`, `PERLU_VERIFIKASI`.
- `statusData`: `LENGKAP` atau `SEBAGIAN`.
- Warga yang pindah tidak dihapus; hunian ditutup.

### 9.4 Iuran

- `JenisIuran` dimiliki oleh RT atau RW.
- `objek`: `RUMAH`, `KK`, `JIWA`, `SUKARELA`.
- `metodeHitung`:
  - `TETAP` — nominal default sama untuk semua objek;
  - `PER_OBJEK` — nominal dapat berbeda per rumah/KK melalui `NilaiIuranObjek`;
  - `PERSENTASE` — persentase dari dasar tertentu;
  - `MANUAL` — nominal ditentukan saat tagihan dibuat.
- `dasarPersentase`:
  - `TAGIHAN_DITETAPKAN` — dari nominal tagihan yang dibuat;
  - `PEMBAYARAN_DITERIMA` — dari pembayaran yang benar-benar masuk;
  - `TOTAL_PENERIMAAN` — dari total penerimaan periode;
  - `JENIS_TERTENTU` — dari jenis iuran tertentu.
- Persentase disimpan sebagai `Decimal(5,2)`. Pembulatan ke rupiah terdekat; aturan pembulatan dapat ditambahkan nanti.
- Pengecualian punya alasan, tanggal mulai, tanggal selesai, dan penyetuju.
- Rumah/KK yang dibebaskan tidak boleh muncul sebagai tunggakan.
- Tagihan menyimpan `aturanSnapshot` agar laporan lama tidak berubah saat aturan diperbarui.
- `objekKey` unik per jenis iuran dan periode, misalnya `RUMAH:<id>` atau `KK:<id>`.
- Pembayaran dapat mencakup beberapa tagihan melalui `AlokasiPembayaran`.
- Pembayaran membuat `KasTransaksi` masuk; pengeluaran membuat `KasTransaksi` keluar. Jangan menghitung ganda.
- Dana iuran tidak disimpan di platform; platform hanya mencatat. Rekening tetap milik RT/RW.

### 9.5 Kontribusi ke RW

- `AturanKontribusi` menghubungkan RT ke RW.
- Metode: `TETAP` atau `PERSENTASE`.
- Persentase dapat dihitung dari tagihan atau pembayaran, sesuai `dasarPersentase`.
- Setoran dicatat per periode dan diverifikasi RW.
- Aturan diberi masa berlaku; perubahan tidak mengubah periode yang sudah ditutup.

### 9.6 Audit

Catat perubahan berikut:

- tambah/ubah/arsip rumah;
- tambah/ubah data KK dan warga;
- tautkan/pindahkan penghuni;
- perubahan jenis iuran dan pengecualian;
- penerbitan tagihan, pembayaran, pembatalan;
- perubahan pengguna dan peran;
- impor dan komit data.

`AuditLog` menyimpan aktor, organisasi, entitas, ID entitas, data sebelum/sesudah, dan waktu.

## 10. Stack dan arsitektur

- Next.js 16.5 App Router
- TypeScript
- Tailwind CSS
- Prisma + PostgreSQL
- Auth JWT HttpOnly + bcrypt
- Zod untuk validasi
- ExcelJS untuk impor
- Docker Compose untuk PostgreSQL lokal

Struktur target:

```text
src/
├─ app/
│  ├─ (auth)/login/
│  ├─ (dashboard)/
│  │  ├─ dashboard/
│  │  ├─ rumah/
│  │  ├─ kk/
│  │  ├─ impor/
│  │  ├─ iuran/
│  │  ├─ laporan/
│  │  ├─ pengaturan/
│  │  └─ audit/
│  └─ api/
├─ components/
├─ lib/
│  ├─ auth/
│  ├─ db/
│  ├─ services/
│  ├─ validation/
│  └─ utils/
└─ server/
```

Prinsip teknis:

- Server Components untuk halaman baca.
- Server Actions/Route Handler untuk mutasi.
- Service layer untuk aturan rumah, hunian, tagihan, pembayaran.
- Transaksi database untuk impor, penautan, pembayaran, dan penutupan periode.
- Jangan menaruh logika uang di komponen React.

## 11. Kriteria penerimaan

### Fase 1

- Login berhasil dan sesi bertahan.
- Pengguna tanpa peran tidak bisa membuka halaman RT.
- Seed OrgUnit pilot tersedia.
- `npm run lint` dan `npm run build` lolos.

### Fase 2

- Rumah dapat dibuat dengan kode wajib dan unik.
- KK hasil impor dapat ditautkan ke rumah.
- Satu KK tidak bisa punya dua hunian aktif.
- Rumah kosong tetap tersimpan.
- Rumah dengan penghuni tetap dan sementara berstatus `CAMPURAN`.
- Mutasi keluar menutup hunian dan menyisakan riwayat.

### Fase 3

- File contoh `sample-data/kk_contoh.xlsx` dapat diimpor.
- KK dengan NIK kosong tetap masuk dengan status data sebagian.
- KK ganda ditolak atau digabung dengan catatan.
- KK tanpa rumah masuk antrean belum tertaut.
- Data `Verifikasi` tidak menjadi warga otomatis.
- Impor dapat dibatalkan sebelum komit.

### Fase 4

- Dua RT dapat memiliki aturan iuran berbeda.
- Nominal per rumah/KK dapat berbeda.
- Pengecualian tidak dihitung sebagai tunggakan.
- Tagihan periode dapat dibuat dengan pratinjau.
- Pembayaran sebagian dan penuh tercatat benar.
- Laporan kas cocok dengan total pembayaran.
- Persentase kontribusi RW dapat dihitung dari dasar yang dipilih.

### Fase 5

- Dashboard menampilkan jumlah rumah, KK, jiwa, status hunian, tunggakan, dan saldo.
- Audit log mencatat perubahan penting.
- Ekspor data dibatasi per peran.
- Tidak ada data asli di repo.

## 12. Keamanan dan privasi

- Rancang selaras UU PDP No. 27/2022.
- NIK, nomor KK, dan kontak adalah data pribadi.
- Mask NIK di daftar dan ekspor; tampilkan lengkap hanya untuk pengurus berwenang.
- Jangan menulis NIK ke log, URL, atau pesan error.
- Batasi ekspor dan catat aktivitas ekspor.
- Backup harian dan uji pemulihan.
- Untuk produksi, pertimbangkan enkripsi NIK di application layer dan hash untuk pencarian.
- File Excel asli tidak boleh disimpan permanen setelah impor.
- Jangan mengirim data penduduk asli ke layanan cloud/AI.

## 13. Roadmap lanjutan

| Fase | Isi |
|---|---|
| 6 | Surat pengantar, pengumuman, agenda, ronda |
| 7 | Dashboard RW dan kelurahan, verifikasi surat |
| 8 | Kecamatan/kota, API, open data agregat |
| 9 | WhatsApp, payment gateway, portal warga |
| 10 | Integrasi SIAK/Prodeskel jika izin tersedia |

## 14. Glosarium

- **RT**: Rukun Tetangga, unit data terkecil.
- **RW**: Rukun Warga, koordinator beberapa RT.
- **KK**: Kartu Keluarga.
- **NIK**: Nomor Induk Kependudukan.
- **Rumah**: unit fisik dengan kode tetap.
- **Hunian**: relasi antara rumah dan KK dengan periode dan jenis domisili.
- **Warga**: anggota keluarga.
- **Iuran**: kewajiban atau kontribusi yang ditetapkan RT/RW.
- **Tagihan**: kewajiban periode tertentu untuk satu objek.
- **Pengecualian**: pembebasan iuran dengan alasan dan masa berlaku.
- **OrgUnit**: unit organisasi dalam hierarki kota sampai RT.

## 15. Dokumen terkait

- `docs/DECISIONS.md` — keputusan yang sudah dikunci.
- `docs/DATA-MODEL.md` — detail entitas dan relasi.
- `docs/IMPORT-KK.md` — spesifikasi impor Excel.
- `docs/UI-FLOWS.md` — layar dan alur pengguna.
- `docs/PROMPTS.md` — urutan prompt untuk Antigravity.
- `prisma/schema.prisma` — draft skema database.