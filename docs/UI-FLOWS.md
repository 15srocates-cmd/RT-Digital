# UI-FLOWS.md — Layar dan Alur Pengguna

## 1. Prinsip UX

- Bahasa Indonesia, singkat, dan jelas.
- Mobile-first; tombol besar dan form satu kolom.
- Jangan memaksa pengguna mengisi data yang belum ada.
- Setiap aksi destruktif harus meminta konfirmasi.
- Setiap proses panjang menampilkan status dan hasil.
- Jangan menampilkan NIK lengkap di daftar.
- Sediakan empty state yang menjelaskan langkah berikutnya.
- Jangan membuat pengguna kehilangan pekerjaan saat validasi gagal.

## 2. Navigasi utama

```text
Dashboard
Rumah
KK & Warga
Impor
Iuran
Laporan
Pengaturan
Audit
```

Item navigasi disesuaikan dengan peran.

## 3. Matriks akses layar

| Layar | SUPER_ADMIN | KETUA_RT | SEKRETARIS_RT | BENDAHARA_RT | WARGA |
|---|---|---|---|---|---|
| Dashboard | Ya | Ya | Ya | Ya | Ringkas |
| Berita | Ya | Ya | Ya | Baca | Baca |
| Layanan | Ya | Ya | Ya | Tidak | Sendiri |
| Rumah | Ya | Ya | Ya | Baca | Tidak |
| KK & Warga | Ya | Ya | Ya | Baca | Sendiri |
| Impor | Ya | Ya | Ya | Tidak | Tidak |
| Iuran | Ya | Ya | Baca | Ya | Tagihan sendiri |
| Laporan | Ya | Ya | Baca | Ya | Tidak |
| Pengaturan | Ya | Ya | Tidak | Tidak | Tidak |
| Audit | Ya | Ya | Tidak | Tidak | Tidak |

Peran `WARGA` sudah dapat login sejak Fase 1 dengan dashboard ringkas, menu **Berita** (baca pengumuman RT), menu **Layanan** (ajukan & pantau layanan warga dasar), serta peta menu `Keluarga Saya` [Fase 2] dan `Tagihan Saya` [Fase 4]. Akun warga dibuatkan oleh pengurus RT dan ditautkan ke KK masing-masing.

## 4. Daftar layar

### 4.1 `/login`

- Email/nomor HP dan kata sandi.
- Pesan error generik, jangan membocorkan apakah akun ada.
- Setelah login, arahkan ke dashboard.

### 4.2 `/dashboard`

Kartu ringkasan:

- Jumlah rumah.
- Rumah dihuni tetap.
- Rumah dihuni sementara.
- Rumah kosong.
- Jumlah KK.
- Jumlah jiwa.
- Tunggakan bulan ini.
- Saldo kas.

Daftar tugas:

- KK belum tertaut.
- Rumah tanpa penghuni.
- Tagihan belum lunas.
- Data dengan NIK belum lengkap.

### 4.3 `/rumah`

Daftar rumah:

- Pencarian kode/alamat/nama pemilik.
- Filter status: semua, tetap, sementara, kosong, campuran.
- Kolom: kode, alamat, status, jumlah KK, jumlah jiwa, aksi.
- Tombol **Tambah Rumah**.
- Badge status berwarna, tetapi jangan mengandalkan warna saja.

Detail rumah:

- Header: kode, alamat, status.
- Tab **Penghuni**: KK aktif, jenis domisili, tanggal mulai, tombol pindah keluar.
- Tab **Riwayat**: hunian lama.
- Tab **Pemilik**: nama, kontak, apakah warga.
- Tab **Iuran**: tagihan dan riwayat pembayaran (fase 4).
- Tab **Catatan**.
- Aksi: edit, arsipkan.

### 4.4 `/rumah/baru`

Form tiga langkah:

**Langkah 1 — Data rumah**

- Kode rumah (wajib, unik per RT).
- Jalan/alamat (wajib).
- Nomor (opsional).
- Status awal: dihuni tetap, dihuni sementara, kosong.
- Nama pemilik (opsional).
- Kontak pemilik (opsional).
- Catatan.

**Langkah 2 — Penghuni**

Jika status kosong, lewati langkah ini.

- Pencarian KK: nama kepala keluarga, nomor KK, atau NIK.
- Hasil pencarian menampilkan: nama kepala, nomor KK, jumlah anggota, asal RT/RW, status penempatan.
- Pilih KK → pilih jenis domisili → tanggal mulai.
- Tombol **Tambah KK baru** jika belum ada.
- Tombol **Tambah KK lain** untuk rumah dengan banyak KK.

**Langkah 3 — Ringkasan**

- Tampilkan data rumah dan KK yang akan ditautkan.
- Tombol **Simpan**.
- Setelah simpan, arahkan ke detail rumah.

Validasi:

- Kode wajib dan unik.
- Nama KK wajib.
- Tanggal mulai tidak boleh di masa depan untuk hunian aktif? Boleh, tetapi beri peringatan.
- Satu KK tidak boleh punya dua hunian aktif.

### 4.5 `/kk`

Daftar KK:

- Pencarian nama kepala/nomor KK.
- Filter: semua, tertaut, belum tertaut, luar wilayah, data sebagian.
- Kolom: nomor KK, kepala keluarga, jumlah anggota, status, rumah.
- Tombol **Tambah KK**.

Detail KK:

- Header: nomor KK, kepala keluarga, status data.
- Data anggota: nama, hubungan, NIK (masked), tanggal lahir.
- Alamat KK asal.
- Hunian aktif: rumah, jenis domisili, tanggal mulai.
- Riwayat hunian.
- Aksi: edit, tautkan ke rumah, pindah, tambah anggota.

### 4.6 `/kk/belum-tertaut`

Antrean penempatan:

- Daftar KK tanpa hunian aktif.
- Tombol **Tautkan ke Rumah**.
- Dropdown rumah yang tersedia + tombol **Buat rumah baru**.
- Setelah ditautkan, KK hilang dari antrean.

### 4.7 `/impor`

Halaman impor:

- Riwayat batch impor.
- Tombol **Impor KK**.
- Tombol **Impor Rumah** (opsional; rumah biasanya dibuat manual).
- Status batch: draft, validasi, siap komit, selesai, gagal.

Wizard impor:

**Langkah 1 — Unggah**

- Pilih file `.xlsx`.
- Tampilkan nama file dan ukuran.
- Peringatan privasi: file berisi data pribadi.

**Langkah 2 — Petakan kolom**

- Deteksi otomatis header.
- Tampilkan mapping kolom Excel → field sistem.
- Pengguna dapat mengubah mapping.
- Pratinjau 5 baris pertama, NIK disamarkan.

**Langkah 3 — Validasi**

- Ringkasan: total KK, total jiwa, valid, peringatan, error.
- Daftar error per baris.
- Tombol **Perbaiki di Excel** atau **Abaikan baris**.
- Tidak boleh komit jika ada error kritis.

**Langkah 4 — Penempatan**

- Tampilkan KK yang belum punya rumah.
- Pengguna dapat menautkan satu per satu.
- Boleh menunda; KK masuk antrean belum tertaut.

**Langkah 5 — Konfirmasi**

- Ringkasan akhir.
- Tombol **Komit Impor**.
- Setelah komit: tampilkan hasil, jumlah berhasil/gagal, tautan ke daftar KK.

### 4.8 `/iuran`

Subnavigasi:

- **Jenis Iuran**
- **Tagihan**
- **Pembayaran**
- **Kas**
- **Laporan**

**Jenis Iuran**

- Daftar aturan per RT.
- Form: nama, objek, metode hitung, nominal, persentase, dasar persentase, periode, masa berlaku.
- Jika metode `PER_OBJEK`, sediakan daftar override per rumah/KK.
- Jika metode `PERSENTASE`, wajib pilih dasar persentase.
- Peringatan jika mengubah aturan yang sudah punya tagihan.

**Tagihan**

- Pilih jenis iuran dan periode.
- Tombol **Pratinjau**.
- Pratinjau menampilkan objek, nominal, pengecualian, total.
- Tombol **Terbitkan**.
- Daftar tagihan: status, jatuh tempo, sisa.
- Aksi: lihat detail, batalkan dengan alasan.

**Pembayaran**

- Form: tanggal, objek, total, metode, bukti, catatan.
- Alokasi otomatis ke tagihan tertua, atau manual.
- Validasi total alokasi.
- Kuitansi sederhana.

**Kas**

- Daftar transaksi masuk/keluar.
- Form pemasukan/pengeluaran.
- Saldo berjalan.
- Koreksi lewat transaksi pembalik.

**Laporan**

- Penerimaan per jenis iuran.
- Tunggakan per rumah/KK.
- Daftar pengecualian.
- Saldo kas.
- Kontribusi ke RW.
- Ekspor CSV/PDF (fase lanjut).

### 4.9 `/pengaturan`

- Profil RT: nama, alamat, ketua, kontak.
- Pengguna dan peran.
- Format nomor surat (fase lanjut).
- Zona waktu.
- Tidak boleh mengubah data organisasi tanpa peran yang sesuai.

### 4.10 `/audit`

- Daftar aktivitas.
- Filter tanggal, aktor, entitas.
- Detail perubahan sebelum/sesudah.
- NIK dimask.

## 5. Alur detail: tambah rumah dan tautkan KK

```text
Klik Tambah Rumah
  → Isi data rumah
  → Jika kosong: simpan
  → Jika dihuni: cari KK
      → Pilih KK
      → Pilih domisili tetap/sementara
      → Isi tanggal mulai
      → Simpan
  → Status rumah dihitung
  → KK pindah dari antrean "belum tertaut" ke "tertaut"
```

Jika KK belum ada:

- Tombol **Tambah KK baru** membuka form KK.
- Setelah KK dibuat, kembali ke langkah penempatan.
- Jangan kehilangan data rumah yang sudah diisi.

## 6. Alur detail: pindah penghuni

```text
Detail KK atau Rumah
  → Pilih Pindah
  → Pilih rumah tujuan
  → Isi tanggal pindah
  → Konfirmasi
  → Hunian lama ditutup
  → Hunian baru dibuat
  → Status kedua rumah dihitung
```

Jika rumah tujuan belum ada, sediakan tombol **Buat rumah baru** tanpa keluar dari alur.

## 7. Alur detail: iuran

```text
Pengaturan → Jenis Iuran → Tambah
  → Pilih objek dan metode
  → Isi nominal/persentase
  → Atur masa berlaku
  → Simpan

Tagihan → Pilih jenis & periode → Pratinjau
  → Periksa objek dan pengecualian
  → Terbitkan

Pembayaran → Catat
  → Pilih objek
  → Isi total & metode
  → Alokasikan
  → Simpan
```

## 8. Empty state

- **Belum ada rumah**: “Mulai dengan menambahkan rumah pertama. Kode rumah wajib diisi.”
- **Belum ada KK**: “Impor data KK dari Excel atau tambahkan manual.”
- **KK belum tertaut**: “Tautkan KK ke rumah agar status hunian dan iuran dapat dihitung.”
- **Belum ada tagihan**: “Buat jenis iuran terlebih dahulu, lalu terbitkan tagihan periode.”
- **Belum ada pembayaran**: “Catat pembayaran pertama untuk melihat laporan kas.”

## 9. Pesan error yang baik

- “Kode rumah sudah dipakai di RT ini. Gunakan kode lain.”
- “KK ini sudah punya hunian aktif. Pindahkan penghuni lama terlebih dahulu.”
- “NIK harus 16 digit. Periksa kembali atau kosongkan jika belum tersedia.”
- “Total alokasi melebihi jumlah pembayaran.”
- “Rumah tidak dapat dihapus karena sudah memiliki riwayat hunian. Arsipkan saja.”

## 10. Aksesibilitas dan perangkat

- Target utama: HP Android layar 5–6 inci.
- Gunakan input `tel`, `number`, dan `date` yang sesuai.
- Jangan membuat tabel lebar tanpa scroll horizontal.
- Gunakan tombol minimal 44px.
- Jangan mengandalkan warna saja untuk status.
- Form harus bisa diselesaikan tanpa zoom.

## 11. Fase berikutnya

- Portal warga.
- Surat pengantar.
- Pengumuman dan agenda.
- Ronda dan tamu.
- Dashboard RW/kelurahan.
- Peta rumah dan QR code.