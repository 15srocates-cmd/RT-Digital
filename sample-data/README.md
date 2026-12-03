# Sample Data — Data Sintetis

Folder ini berisi data fiktif untuk pengembangan dan pengujian. **Tidak ada data penduduk asli di sini.**

## File

### `rumah_contoh.xlsx`

8 rumah:

| Kode | Jalan | Status | Catatan |
|---|---|---|---|
| R-001 | Jl. Lavender No. 1 | TETAP | Rumah milik |
| R-002 | Jl. Lavender No. 3 | SEMENTARA | Kontrakan |
| R-003 | Jl. Flamboyan No. 5 | KOSONG | Rumah kosong |
| R-004 | Jl. Flamboyan No. 7 | TETAP | Rumah milik |
| R-005 | Jl. Agave No. 2 | CAMPURAN | Rumah induk + kontrakan |
| R-006 | Jl. Agave No. 4 | TETAP | Rumah milik |
| R-007 | Jl. Lavender No. 9 | KOSONG | — |
| R-008 | Jl. Flamboyan No. 11 | KOSONG | — |

### `kk_contoh.xlsx`

Sheet `KK`: 6 KK, 18 jiwa.

- KK-001: 4 anggota, semua NIK terisi, domisili tetap.
- KK-002: 3 anggota, KK di luar wilayah (RT 003/RW 002), 1 NIK kosong, domisili sementara.
- KK-003: 2 anggota, kepala keluarga tanpa NIK.
- KK-004: 5 anggota, semua NIK terisi.
- KK-005: 1 anggota, lansia.
- KK-006: 3 anggota, nomor KK diulang di setiap baris, ada anggota “Famili Lain”.

Sheet `Verifikasi`: 2 KK luar wilayah untuk menguji daftar verifikasi.

## Skenario penautan yang disarankan

| KK | Rumah | Domisili |
|---|---|---|
| KK-001 | R-001 | TETAP |
| KK-002 | R-002 | SEMENTARA |
| KK-003 | R-004 | TETAP |
| KK-004 | R-005 | TETAP |
| KK-005 | R-006 | TETAP |
| KK-006 | R-005 | SEMENTARA |

Hasil yang diharapkan:

- R-005 berstatus `CAMPURAN` karena dihuni KK tetap dan KK sementara.
- R-003, R-007, R-008 tetap `KOSONG`.
- KK-002 tetap menyimpan alamat KK asal di luar wilayah.
- Jumlah warga dengan NIK kosong: 2.
- KK-003 memiliki status data `SEBAGIAN`.

## Hal yang diuji

- Impor KK dengan NIK kosong.
- Impor KK dengan alamat luar wilayah.
- Penautan satu rumah ke banyak KK.
- Status rumah otomatis.
- Pencarian KK berdasarkan nama/nomor KK.
- Antrean KK belum tertaut.
- Rumah kosong tetap tersimpan.

## Peringatan

Semua nama, NIK, nomor KK, dan nomor telepon adalah fiktif. Jangan menambahkan data asli ke folder ini.