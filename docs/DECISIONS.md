# DECISIONS.md — Keputusan yang Sudah Dikunci

Dokumen ini mencegah agent mengubah arah tanpa persetujuan. Setiap keputusan memiliki konsekuensi teknis.

| No | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| 1 | Satu platform hierarkis, bukan aplikasi terpisah per RT | Integrasi RW/kelurahan/kota membutuhkan satu sumber data | Semua data ter-scope `OrgUnit`; RBAC berbasis organisasi |
| 2 | Rumah menjadi akar data | Rumah tetap ada meski penghuni berganti; cocok dengan pendataan lapangan | `Rumah` → `Hunian` → `Keluarga` → `Warga` |
| 3 | Kode rumah dibuat otomatis secara internal oleh sistem (disembunyikan dari form input) | Pengurus cukup mengisi Jalan/Gang + Nomor + Patokan/Pemilik agar pendataan lapangan cepat, sementara sistem tetap menjaga identitas unik per RT di database | Auto-generate `R-001`, `R-002`, ... per RT di server + unique constraint `(orgUnitId, kode)`; tampilan fokus pada Jalan/Gang & Nomor |
| 4 | Fitur tambah rumah dapat menautkan KK yang sudah diimpor | Data awal berupa Excel KK tanpa alamat rumah | Dua pintu masuk: tambah rumah atau tautkan dari detail KK |
| 5 | Satu KK maksimal satu hunian aktif | Mencegah data ganda | Service check + partial unique index PostgreSQL |
| 6 | Satu rumah boleh banyak KK | Kos, kontrakan, keluarga gabungan | Status rumah bisa `CAMPURAN` |
| 7 | Status rumah diturunkan dari hunian aktif | Menghindari status manual yang tidak konsisten | Service menghitung ulang setelah mutasi |
| 8 | Domisili ditentukan oleh rumah, bukan alamat KK | Penghuni sewa/kontrak sering ber-KK di luar RT | `Keluarga.alamatKK` terpisah dari `Hunian.rumahId` |
| 9 | NIK opsional saat impor | 47 dari 131 jiwa pada data pilot belum punya NIK | `nik` nullable, unique jika diisi; status data sebagian |
| 10 | Iuran configurable per RT | Setiap RT punya kesepakatan berbeda | Aturan disimpan sebagai data, bukan kode |
| 11 | Nominal iuran boleh berbeda per objek | Kesepakatan bisa berbeda per rumah/KK | `NilaiIuranObjek` untuk override nominal |
| 12 | Persentase memiliki dasar eksplisit | Persentase tagihan vs pembayaran berbeda hasilnya | Enum `DasarPersentase`; snapshot aturan di tagihan |
| 13 | Pengecualian bukan tunggakan | Rumah kosong/lansia/tidak mampu bisa dibebaskan | Status `BEBAS` terpisah dari `TUNGGAKAN` |
| 14 | Tagihan menyimpan snapshot aturan | Laporan lama tidak boleh berubah saat aturan baru | Kolom `aturanSnapshot` JSON |
| 15 | Dana tidak disimpan di platform | Kepercayaan dan audit | Platform hanya mencatat; rekening milik RT/RW |
| 16 | Impor memakai staging dan pratinjau | Data Excel kotor dan berisi PII | `ImportBatch`, `ImportRow`, komit transaksi |
| 17 | Data `Verifikasi` tidak otomatis menjadi warga | Alamat KK bukan bukti domisili | Simpan sebagai luar wilayah/perlu verifikasi |
| 18 | PostgreSQL sejak awal | Integrasi dan akses bersamaan | Prisma provider `postgresql`; Docker lokal |
| 19 | Next.js 16.5 App Router | Mengikuti proyek yang ada | Wajib membaca dokumentasi lokal Next.js 16 |
| 20 | Data asli tidak masuk repo/prompt cloud | Melindungi NIK dan data pribadi | Gunakan sample sintetis; impor asli hanya di lokal/produksi |
| 21 | Surat, RW, dan integrasi ditunda | Fokus pada fondasi data dan iuran | Masuk fase 6+ |
| 22 | Pilot satu RT, puluhan KK | Skala kecil, kualitas data lebih penting | Optimalkan UX pengurus, bukan fitur massal |
| 23 | Login peran `WARGA` masuk sejak MVP (akun dibuatkan pengurus RT dan ditautkan ke KK) | Warga adalah pengguna langsung aplikasi untuk melihat data keluarga dan tagihan sendiri tanpa perlu integrasi OTP WhatsApp | `User.keluargaId` opsional; otorisasi server mengunci `WARGA` hanya pada `Keluarga` miliknya; dashboard ringkas warga aktif sejak Fase 1 |
| 24 | Fitur **Berita** dan **Layanan Warga dasar** diaktifkan sejak Fase 1 | Warga membutuhkan fitur yang langsung bermanfaat (membaca pengumuman RT dan mengajukan layanan/surat dasar) saat login | Tambah tabel `Berita` dan `PermohonanLayanan` ter-scope `OrgUnit`; PDF resmi surat pengantar & penarikan data KK/Rumah otomatis tetap menyusul di fase lanjutan |
| 25 | Fitur **Scan/Upload Foto KK** direncanakan sebagai opsi tambahan di samping Impor Excel & Input Manual (pasca-MVP) | Mempermudah input KK baru di lapangan sambil menjaga privasi dokumen kependudukan (UU PDP) | Alur wajib: Foto/Upload KK → Ekstrak otomatis ke Form Pratinjau → Pengurus cek & koreksi → Simpan → Hapus file foto KK (tidak menyimpan foto mentah permanen di server); pilihan Impor Excel tetap tersedia |

## Keputusan yang masih terbuka

- Apakah RW juga memungut iuran langsung, atau hanya menerima kontribusi dari RT? Skema mendukung keduanya; konfirmasi saat fase RW.
- Aturan pembulatan persentase: ke bawah, terdekat, atau ke atas. Sementara gunakan terdekat ke rupiah.
- Apakah perlu tanda tangan digital pada surat? Ditunda.
- Apakah di fase lanjutan warga perlu login tambahan via OTP WhatsApp selain akun yang dibuatkan pengurus? Ditunda ke fase 9.

## Cara mengubah keputusan

Jika agent menemukan keputusan yang tidak lagi sesuai:

1. Jangan langsung mengubah kode.
2. Tulis usulan perubahan dan dampaknya.
3. Minta persetujuan pengguna.
4. Perbarui dokumen ini sebelum implementasi.