# IMPORT-KK.md — Spesifikasi Impor Excel KK

## 1. Tujuan

Memasukkan data KK dan warga dari Excel ke sistem tanpa mengorbankan kualitas data. Impor tidak langsung menulis ke tabel utama. Data masuk ke staging, ditampilkan dalam pratinjau, lalu dikomit setelah pengurus memeriksa.

Prinsip:

- Tidak menebak alamat atau nomor rumah.
- NIK boleh kosong.
- KK ganda dan NIK ganda harus terdeteksi.
- Data luar wilayah tidak otomatis menjadi warga.
- File asli tidak disimpan permanen.

## 2. Struktur file sumber nyata

File pilot: `data_penduduk_2026_rekap_gabungan_lengkap_REBUILT.xlsx`.

Sheet `Sheet1`:

- Baris 1–3: judul.
- Baris 7–8: header dua tingkat.
- Data mulai baris 9.
- Satu KK terdiri dari beberapa baris; baris kepala keluarga memiliki `No`, `RW`, `RT`, `No. KK`, dan `Nama`.
- Anggota keluarga bisa memiliki `No. KK` yang sama di setiap baris, atau kosong.
- Ada baris kosong sebagai pemisah.
- Kolom `No` hanya diisi pada baris kepala keluarga.
- Kolom `RW` dan `RT` hanya diisi pada baris kepala keluarga.

Sheet `Verifikasi`:

- Daftar KK yang dinyatakan di luar wilayah.
- Hanya berisi nama kepala keluarga, nomor KK, RT/RW pada KK, status, dan catatan.
- Tidak memuat data anggota.
- **Jangan impor sebagai warga otomatis.** Simpan sebagai data luar wilayah/perlu verifikasi.

Sheet `Rekap` dan `Catatan Rekonstruksi`:

- Ringkasan saja; tidak diimpor.

## 3. Mapping kolom

| Kolom Excel | Field target | Aturan |
|---|---|---|
| A `No` | — | Penanda baris kepala keluarga; tidak disimpan |
| B `RW` | `Keluarga.rwAsal` | Ambil dari baris kepala; normalisasi angka |
| C `RT` | `Keluarga.rtAsal` | Ambil dari baris kepala; normalisasi angka |
| D `Nama` | `Warga.nama` | Wajib; trim dan rapikan spasi. Untuk baris kepala, isi juga `Keluarga.namaKepalaKeluarga` |
| E `No. KK` | `Keluarga.noKK` | 16 digit; forward fill untuk anggota |
| F `No. NIK` | `Warga.nik` | 16 digit; boleh kosong |
| G `tempat lahir` | `Warga.tempatLahir` | Opsional |
| H `Tgl Lahir` | `Warga.tanggalLahir` | Format `DD-MM-YYYY` |
| I/J `Jenis kelamin` | `Warga.jenisKelamin` | `L` atau `P`; case-insensitive |
| K `Hub Kel` | `Warga.hubunganKeluarga` | Kepala Keluarga, Istri, Anak, Cucu, Orang Tua, Famili Lain, dll. |
| L `Agama` | `Warga.agama` | Normalisasi |
| M `Pendidikan` | `Warga.pendidikan` | Normalisasi |
| N `Pekerjaan` | `Warga.pekerjaan` | Normalisasi |
| O `Kewarganegaraan` | `Warga.kewarganegaraan` | Default `WNI` |
| P `Tempat asal` | `Warga.tempatAsal` | Bukan alamat rumah |
| Q `Jumlah keluarga L` | — | Validasi saja |
| R `Jumlah keluarga P` | — | Validasi saja |
| S `Permanen` | — | Kosong pada data pilot; jangan dipakai untuk status hunian |
| T `Non Permanen` | — | Sama seperti S |
| U `Jumlah` | — | Formula; abaikan |

Status hunian **tidak** diambil dari kolom Permanen/Non Permanen. Status hunian ditentukan saat KK ditautkan ke rumah.

Posisi kolom di atas mengikuti file pilot. Parser wajib memetakan berdasarkan **nama header**, bukan indeks kolom, karena `sample-data/kk_contoh.xlsx` memakai layout lebih sederhana: header satu baris, kolom A–R, dan kolom `Keterangan` menggantikan `Permanen`/`Non Permanen`/`Jumlah`.

## 4. Aturan parsing

### 4.1 Menemukan header

- Cari baris yang mengandung `Nama`, `No. KK`, dan `No. NIK`.
- Dukung header satu tingkat dan dua tingkat. Untuk dua tingkat, gabungkan header tingkat atas dan bawah.
- Jika header tidak ditemukan, minta pengguna memilih baris header secara manual.

### 4.2 Mengelompokkan KK

- Iterasi baris data dari baris setelah header.
- Abaikan baris kosong.
- Jika kolom `No. KK` terisi, mulai grup KK baru.
- Jika kolom `No. KK` kosong, gunakan KK terakhir (forward fill).
- Baris dengan `No` terisi dianggap kepala keluarga.
- Baris dengan `Hub Kel` bernilai `KEPALA KELUARGA` atau `KK` juga dianggap kepala keluarga.
- Jika baris anggota muncul sebelum ada KK, tandai error.
- Jika satu KK punya lebih dari satu kepala keluarga, tandai error dan minta koreksi.

### 4.3 Jumlah anggota

- Hitung jumlah baris dalam grup.
- Bandingkan dengan `Q + R` jika keduanya terisi.
- Jika tidak cocok, beri peringatan, bukan error. Data pilot sudah cocok, tetapi file lain bisa berbeda.

## 5. Normalisasi

- **Nama**: trim, hilangkan spasi ganda, pertahankan gelar.
- **NIK**: hapus karakter non-digit; harus 16 digit; jika tidak, jadikan null + peringatan.
- **No. KK**: hapus karakter non-digit; harus 16 digit; jika tidak, jadikan null + peringatan.
- **Tanggal**: parse `DD-MM-YYYY`; simpan sebagai DateTime UTC tengah malam.
- **Jenis kelamin**: `L`, `LAKI-LAKI`, `LAKI LAKI` → `L`; `P`, `PEREMPUAN`, `WANITA` → `P`.
- **Agama**: `ISLAM`, `KRISTEN`, `KATOLIK`, `HINDU`, `BUDDHA`, `KONGHUCU`, `LAINNYA`.
- **Pendidikan**: pertahankan nilai yang dikenal; jika tidak dikenal, simpan teks asli.
- **Pekerjaan**: trim; jangan mengubah arti.
- **Kewarganegaraan**: `WNI`/`WNA`; default `WNI`.

## 6. Validasi

### Error — baris/grup tidak boleh dikomit

- Nama kosong.
- `No. KK` duplikat di batch atau sudah ada di database.
- NIK duplikat di batch atau sudah ada di database.
- Tanggal lahir tidak valid.
- Lebih dari satu kepala keluarga dalam satu KK.
- Anggota muncul sebelum kepala keluarga.
- NIK atau No. KK berisi karakter non-digit setelah dibersihkan dan tidak bisa diperbaiki.
- KK tanpa anggota.

### Peringatan — boleh dikomit dengan status data sebagian

- NIK kosong.
- Jenis kelamin kosong.
- Agama/pendidikan/pekerjaan kosong.
- Jumlah anggota tidak cocok dengan kolom Q+R.
- Alamat KK berada di luar RT target.
- KK belum ditautkan ke rumah.
- Nama terlihat tidak lengkap.

### Fatal — batch ditolak

- File bukan `.xlsx` atau rusak.
- Sheet tidak ditemukan.
- Header tidak bisa ditentukan.
- File melebihi batas ukuran, misalnya 10 MB.

## 7. Anomali pada data pilot

Data pilot memiliki kondisi berikut:

- `Sheet1` berisi **32 KK** (31 berlabel RT 05/RW 09, 1 berlabel RT 03/RW 07), sedangkan catatan menyebut 31 KK sasaran.
- Satu KK outlier tidak tercantum di `Verifikasi`.
- `Sheet1` + `Verifikasi` berisi **45 KK unik**, sedangkan catatan menyebut 44 KK unik.
- **47 dari 131 jiwa** tidak punya NIK; 13 kepala keluarga tanpa NIK.
- Tidak ada alamat atau nomor rumah per KK.
- Rekap jalan hanya agregat: Lavender 10 KK, Flamboyan 8 KK, Agave/Agape 11 KK, belum teridentifikasi 2 KK.
- Kolom Permanen/Non Permanen kosong.
- Ada satu duplikat dokumen yang sudah dideduplikasi.

Penanganan:

1. **Jangan otomatis memasukkan KK outlier.** Tandai untuk verifikasi.
2. **Jangan memasukkan 13 KK luar sebagai warga.** Simpan sebagai data luar wilayah.
3. **NIK kosong tetap diimpor** dengan `statusData = SEBAGIAN`.
4. **Jangan menebak rumah dari alamat**, karena tidak ada alamat.
5. **Cocokkan rumah secara manual** lewat fitur tambah rumah/tautkan KK.
6. **Catat sumber dan batch** agar perubahan data bisa dilacak.

## 8. Alur impor di aplikasi

```text
Upload
  → Deteksi sheet & header
  → Parsing ke ImportRow (staging)
  → Pratinjau per KK
  → Validasi & daftar error
  → Perbaikan/koreksi
  → Opsional: tautkan ke rumah
  → Komit transaksi
  → Audit + hapus file
```

### 8.1 Upload

- Hanya `.xlsx`.
- Batas ukuran 10 MB.
- Simpan sementara di folder terbatas, bukan di `public/`.
- Nama file disanitasi.

### 8.2 Pratinjau

Tampilkan per KK:

- nomor KK;
- nama kepala keluarga;
- jumlah anggota;
- NIK lengkap/tidak;
- RT/RW asal;
- status valid/peringatan/error;
- rumah yang sudah ditautkan, jika ada.

### 8.3 Penautan rumah

- Bisa dilakukan saat impor atau ditunda.
- Jika ditunda, KK masuk antrean “Belum tertaut”.
- Jangan memaksa semua KK punya rumah sebelum komit.
- KK luar wilayah boleh tetap tanpa rumah.

### 8.4 Komit

Dalam satu transaksi:

1. Buat `ImportBatch` status `SELESAI`.
2. Buat `Keluarga` dan `Warga`.
3. Buat `Hunian` jika rumah sudah dipilih.
4. Perbarui status rumah.
5. Tulis `AuditLog`.
6. Tandai `ImportRow` sebagai `DIKOMIT`.
7. Hapus file sementara.

Jika gagal, rollback seluruh batch.

## 9. Data luar wilayah

Data `Verifikasi`:

- Simpan sebagai `Keluarga` dengan `statusWilayah = LUAR_WILAYAH`.
- `namaKepalaKeluarga` diisi dari kolom nama.
- `noKK` disimpan.
- `rtAsal`/`rwAsal` dari kolom RT/RW.
- `catatan` berisi alasan.
- Tidak punya `Warga` sampai data lengkap diberikan.
- Tidak masuk tagihan.
- Bisa dinaikkan menjadi warga jika terbukti tinggal di RT target dan ditautkan ke rumah.

## 10. Keamanan impor

- Jangan menampilkan NIK lengkap di pratinjau; gunakan masking.
- Jangan menulis NIK ke log.
- File asli dihapus setelah komit.
- Hanya `KETUA_RT`, `SEKRETARIS_RT`, dan `SUPER_ADMIN` yang boleh impor.
- Catat aktivitas impor di `AuditLog`.
- Jangan mengizinkan unduh ulang file asli dari aplikasi.

## 11. Skenario uji dengan data sintetis

Gunakan `sample-data/kk_contoh.xlsx`:

1. Impor 6 KK.
2. Pastikan KK dengan NIK kosong masuk dengan status data sebagian.
3. Pastikan KK dengan alamat luar wilayah masuk sebagai `PERLU_VERIFIKASI` atau `LUAR_WILAYAH`.
4. Pastikan KK ganda ditolak.
5. Tautkan KK ke rumah dari `sample-data/rumah_contoh.xlsx`.
6. Pastikan rumah kosong tetap ada.
7. Pastikan rumah dengan dua KK berstatus `CAMPURAN`.

## 12. Yang tidak boleh dilakukan

- Menebak nomor rumah dari nama jalan.
- Menjadikan NIK sebagai syarat wajib impor.
- Memasukkan 13 KK luar wilayah sebagai warga tanpa verifikasi.
- Mengubah status hunian berdasarkan kolom Permanen/Non Permanen yang kosong.
- Menyimpan file asli di repo.
- Menghapus data lama saat impor ulang; gunakan pembaruan atau pembatalan dengan audit.