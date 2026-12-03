# PROMPTS.md — Urutan Prompt untuk Antigravity

Gunakan prompt satu per satu. Jangan menggabungkan seluruh fase dalam satu instruksi. Setelah setiap fase, review diff dan jalankan pemeriksaan.

## Aturan umum untuk semua prompt

- Antigravity harus membaca `AGENTS.md` dan dokumen di `docs/` sebelum mulai.
- Jangan memakai data penduduk asli.
- Jangan menambah dependensi tanpa persetujuan.
- Jangan mengubah dokumen keputusan tanpa persetujuan.
- Tampilkan rencana singkat sebelum mengubah banyak file.
- Setelah selesai: `npm run lint` dan `npm run build`.
- Commit hanya setelah review.

## Prompt 0 — Baca dan pahami

```text
Baca file berikut sebelum menulis kode:
- AGENTS.md
- docs/HANDOFF.md
- docs/DECISIONS.md
- docs/DATA-MODEL.md
- docs/IMPORT-KK.md
- docs/UI-FLOWS.md
- prisma/schema.prisma

Tugas:
1. Ringkas tujuan aplikasi, aktor, dan alur MVP.
2. Ringkas aturan rumah, KK, hunian, dan iuran.
3. Daftar pertanyaan jika ada kontradiksi atau hal yang belum jelas.
4. Usulkan urutan implementasi per fase, tanpa menulis kode.

Jangan menulis kode pada tahap ini.
```

Setelah jawaban diperiksa, lanjut ke Prompt 1.

## Prompt 1 — Fondasi, auth, dan organisasi

```text
Implementasikan Fase 1 saja.

Lingkup:
1. Pastikan proyek Next.js 16.5 App Router, TypeScript, Tailwind, Prisma,
   PostgreSQL sudah terpasang. Baca dokumentasi lokal Next.js 16 sebelum coding.
2. Siapkan koneksi database dan migrasi awal berdasarkan prisma/schema.prisma.
3. Perbaiki skema jika ada kesalahan sintaks, tetapi jangan mengubah keputusan
   domain di docs/DECISIONS.md.
4. Setelah migrasi awal, terapkan constraint tambahan dari
   prisma/sql/constraints.sql melalui migrasi SQL manual.
5. Buat auth:
   - login/logout;
   - password bcrypt;
   - sesi JWT HttpOnly dengan jose;
   - helper `requireRole` dan `requireOrgAccess`.
6. Buat seed:
   - OrgUnit: Kota Sukabumi → Kecamatan Cibeureum → Kelurahan Babakan →
     RW 009 → RT 005;
   - satu pengguna SUPER_ADMIN;
   - satu KETUA_RT, satu SEKRETARIS_RT, satu BENDAHARA_RT;
   - dokumentasikan akun demo di README; jangan gunakan di produksi.
7. Buat layout dashboard dasar dan navigasi sesuai peran.
8. Buat halaman login dan dashboard kosong yang aman.

Aturan:
- Jangan mengerjakan rumah, KK, impor, atau iuran pada fase ini.
- Jangan menampilkan data pribadi.
- Semua halaman dashboard harus dilindungi.
- Jangan menambah dependensi di luar yang sudah disetujui.

Setelah selesai:
- jalankan `npx prisma migrate dev --name init`;
- jalankan `npm run lint`;
- jalankan `npm run build`;
- laporkan file yang berubah dan hasil pemeriksaan.
```

## Prompt 2 — Rumah, KK, dan penautan hunian

```text
Implementasikan Fase 2.

Lingkup:
1. CRUD Rumah:
   - daftar, pencarian, filter status;
   - form tambah/edit;
   - kode wajib dan unik per RT;
   - arsip, bukan hapus permanen.
2. CRUD Keluarga dan Warga:
   - daftar KK;
   - detail KK dan anggota;
   - form tambah KK/warga;
   - NIK opsional dan unik jika diisi.
3. Penautan hunian:
   - dari detail rumah: cari KK, pilih domisili, tanggal mulai;
   - dari detail KK: tautkan ke rumah atau buat rumah baru;
   - satu KK maksimal satu hunian aktif;
   - satu rumah boleh banyak KK.
4. Status rumah otomatis:
   - KOSONG, TETAP, SEMENTARA, CAMPURAN;
   - hitung ulang setelah tautkan/pindah/keluar.
5. Pindah penghuni:
   - tutup hunian lama;
   - buat hunian baru;
   - simpan riwayat.
6. Antrean "KK belum tertaut".
7. Audit log untuk perubahan rumah, KK, warga, dan hunian.

Aturan:
- Jangan membuat tagihan atau iuran pada fase ini.
- Jangan mengimpor Excel pada fase ini.
- Jangan menghapus riwayat hunian.
- Gunakan transaksi untuk penautan dan pindah.

Setelah selesai:
- uji dengan data rumah/KK manual;
- jalankan lint dan build;
- laporkan acceptance criteria yang terpenuhi.
```

## Prompt 3 — Impor Excel KK

```text
Implementasikan Fase 3 sesuai docs/IMPORT-KK.md.

Lingkup:
1. Halaman impor dengan riwayat batch.
2. Upload file .xlsx, simpan sementara di luar public/.
3. Parsing:
   - deteksi sheet dan header;
   - abaikan baris kosong dan judul;
   - kelompokkan per KK dengan forward fill;
   - identifikasi kepala keluarga.
4. Simpan hasil parsing ke ImportBatch dan ImportRow (staging).
5. Pratinjau per KK, NIK dimask.
6. Validasi:
   - KK duplikat;
   - NIK duplikat;
   - NIK/tanggal tidak valid;
   - lebih dari satu kepala keluarga;
   - anggota sebelum kepala keluarga.
7. Peringatan untuk NIK kosong dan data belum lengkap.
8. Penautan rumah opsional saat impor.
9. Komit transaksi:
   - buat Keluarga/Warga;
   - buat Hunian jika rumah dipilih;
   - perbarui status rumah;
   - tulis audit;
   - hapus file sementara.
10. Data sheet Verifikasi masuk sebagai luar wilayah, bukan warga otomatis.

Gunakan sample-data/kk_contoh.xlsx untuk pengujian.
Jangan memakai file penduduk asli.

Setelah selesai:
- uji impor 6 KK sintetis;
- uji KK dengan NIK kosong;
- uji KK ganda;
- uji KK belum tertaut;
- jalankan lint dan build.
```

## Prompt 4 — Iuran dan kas

```text
Implementasikan Fase 4.

Lingkup:
1. Pengaturan JenisIuran per RT:
   - objek RUMAH/KK/JIWA/SUKARELA;
   - metode TETAP/PER_OBJEK/PERSENTASE/MANUAL;
   - nominal default;
   - persentase dan dasar persentase;
   - periode dan masa berlaku.
2. Nilai khusus per rumah/KK.
3. Pengecualian dengan alasan dan masa berlaku.
4. Pratinjau dan penerbitan Tagihan:
   - objekKey unik per jenis dan periode;
   - snapshot aturan;
   - status DRAFT/TERBIT/SEBAGIAN/LUNAS/BATAL.
5. Pembayaran dan AlokasiPembayaran:
   - tunai/transfer;
   - alokasi ke satu atau beberapa tagihan;
   - kuitansi sederhana.
6. KasTransaksi masuk/keluar dan saldo.
7. Laporan:
   - penerimaan per jenis;
   - tunggakan;
   - pengecualian;
   - saldo kas.
8. Aturan kontribusi RT ke RW:
   - tetap atau persentase;
   - setoran per periode.
9. Audit untuk perubahan iuran, tagihan, pembayaran, dan kas.

Aturan:
- Jangan mengubah tagihan lama saat aturan baru dibuat.
- Jangan mencampur BEBAS dengan TUNGGAKAN.
- Jangan mencatat pemasukan dua kali.
- Gunakan transaksi untuk pembayaran dan alokasi.

Setelah selesai:
- uji dua RT dengan aturan berbeda;
- uji nominal berbeda per rumah/KK;
- uji pengecualian;
- uji pembayaran sebagian;
- uji laporan kas;
- jalankan lint dan build.
```

## Prompt 5 — Dashboard, audit, dan hardening

```text
Implementasikan Fase 5.

Lingkup:
1. Dashboard:
   - jumlah rumah;
   - rumah tetap/sementara/kosong/campuran;
   - jumlah KK dan jiwa;
   - tunggakan periode berjalan;
   - saldo kas;
   - daftar tugas: KK belum tertaut, NIK belum lengkap, tagihan belum lunas.
2. Audit:
   - halaman daftar dan detail;
   - filter tanggal, aktor, entitas;
   - masking NIK.
3. Ekspor laporan dasar (CSV) dengan pembatasan peran.
4. Perbaikan UX:
   - empty state;
   - pesan error;
   - loading state;
   - konfirmasi aksi destruktif.
5. Pengujian:
   - unit test untuk service iuran dan status rumah;
   - integration test untuk impor dan penautan;
   - build production.
6. Dokumentasi README:
   - cara setup;
   - cara migrasi;
   - akun seed;
   - cara impor.

Jangan menambahkan surat, portal warga, atau integrasi luar pada fase ini.

Setelah selesai:
- jalankan lint, test, dan build;
- laporkan hasil dan sisa risiko.
```

## Checklist review setelah setiap fase

- [ ] Tidak ada data penduduk asli di repo.
- [ ] Tidak ada NIK lengkap di log atau pesan error.
- [ ] Semua query data dibatasi organisasi.
- [ ] Otorisasi diperiksa di server.
- [ ] Migrasi dapat dijalankan dari database kosong.
- [ ] `npm run lint` lolos.
- [ ] `npm run build` lolos.
- [ ] Alur utama fase diuji manual.
- [ ] Audit log tercatat untuk perubahan penting.
- [ ] Dokumen diperbarui jika ada keputusan baru.

## Format commit yang disarankan

```text
feat: fase 1 fondasi auth dan organisasi
feat: fase 2 rumah kk dan penautan hunian
feat: fase 3 impor excel kk
feat: fase 4 iuran dan kas
feat: fase 5 dashboard audit dan hardening
fix: ...
docs: ...
```

## Jika agent menyimpang

Hentikan dan kembalikan ke dokumen:

```text
Berhenti. Keputusan ini bertentangan dengan docs/DECISIONS.md.
Baca ulang dokumen tersebut, jelaskan dampaknya, dan ajukan koreksi
sebelum mengubah kode.
```