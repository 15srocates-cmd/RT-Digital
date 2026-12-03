# AGENTS.md — Aturan Kerja untuk Antigravity

Anda adalah senior full-stack engineer yang membangun aplikasi **RT Digital**. Baca dokumen di `docs/` sebelum menulis kode. Dokumen tersebut adalah sumber kebenaran, bukan asumsi dari model.

## Urutan membaca

1. `docs/HANDOFF.md`
2. `docs/DECISIONS.md`
3. `docs/DATA-MODEL.md`
4. `docs/IMPORT-KK.md`
5. `docs/UI-FLOWS.md`
6. `docs/PROMPTS.md`

Jika ada konflik antar dokumen, berhenti dan tanyakan. Jangan mengarang keputusan baru.

## Stack

- Next.js **16.5** App Router
- TypeScript
- Tailwind CSS
- Prisma ORM
- PostgreSQL
- Auth sesi JWT HttpOnly (`jose`), password `bcryptjs`
- Validasi `zod`
- Pembacaan Excel `exceljs`

## Peringatan Next.js 16

Next.js 16 memiliki breaking changes. Sebelum menulis kode:

1. Baca dokumentasi lokal di `node_modules/next/dist/docs/`.
2. Jangan memakai pola Next.js lama dari ingatan model.
3. Periksa deprecation notice.
4. Jika ragu tentang API, tanyakan atau baca dokumentasi lokal.

Jangan meng-upgrade Next.js tanpa persetujuan.

## Perintah

```bash
npm run dev
npm run lint
npm run build
npx prisma migrate dev --name <nama-migrasi>
npx prisma generate
npx prisma studio
```

Setelah migrasi awal, terapkan constraint tambahan dari `prisma/sql/constraints.sql` melalui migrasi SQL manual. Jangan menghapus partial unique index untuk hunian aktif.

Jika proyek memakai script berbeda, sesuaikan dengan `package.json` dan tulis di README.

## Aturan arsitektur

- Gunakan App Router dan Server Components secara default.
- Mutasi data lewat Server Actions atau Route Handler; validasi input dengan Zod.
- Jangan pernah mempercayai input dari client.
- Semua query data organisasi harus dibatasi `orgUnitId` dan turunannya.
- Cek otorisasi di server, bukan hanya menyembunyikan tombol di UI.
- Logika uang dan status hunian harus berada di service layer, bukan di komponen UI.
- Gunakan transaksi database untuk operasi yang menyentuh beberapa tabel: impor, penautan KK, pembayaran, penutupan periode.
- Jangan menyimpan NIK di log, pesan error, atau URL.

## Aturan data dan privasi

- Jangan pernah commit data penduduk asli.
- Jangan mengirim file Excel asli ke prompt cloud.
- Gunakan `sample-data/` yang sintetis untuk pengembangan.
- NIK dan nomor KK adalah data pribadi: mask di UI, batasi ekspor, catat akses.
- Jangan menampilkan NIK lengkap di daftar; gunakan masking seperti `3272******0001`.
- File impor asli harus diproses di server dan dihapus setelah validasi/komit.
- Jangan menambahkan data pribadi ke fixture otomatis tanpa persetujuan.

## Konvensi kode

- Nama variabel, fungsi, model, dan route dalam bahasa Inggris.
- Label UI dalam bahasa Indonesia.
- Format uang dalam Rupiah, tanpa desimal.
- Tanggal disimpan UTC di database; tampilan menggunakan zona waktu Asia/Jakarta.
- Enum status memakai huruf besar, misalnya `TETAP`, `SEMENTARA`, `KOSONG`.
- Gunakan `cuid()` untuk ID.
- Semua tabel transaksi memiliki `createdAt` dan `updatedAt`.
- Audit log wajib untuk perubahan data warga, rumah, iuran, dan pembayaran.

## Gaya kerja

- Kerjakan satu fase per prompt.
- Sebelum mengubah banyak file, tampilkan rencana singkat.
- Setelah selesai, jalankan lint dan build.
- Jangan memodifikasi dokumen di `docs/` tanpa persetujuan; jika menemukan kontradiksi, laporkan.
- Jangan menambah dependensi baru tanpa alasan dan persetujuan.
- Jangan membuat seluruh fitur sekaligus.

## Definisi selesai per fase

- Kode dapat di-build.
- Lint lolos.
- Migrasi database dapat dijalankan.
- Alur utama fase tersebut dapat diuji manual.
- Tidak ada data asli atau rahasia di repo.
- Perubahan dijelaskan dalam ringkasan singkat.

## Fokus MVP

Fase 1 hanya mencakup:

1. Auth, role, dan OrgUnit hierarkis.
2. Master rumah dan form tambah rumah.
3. Data KK/warga dan penautan ke rumah.
4. Status hunian.
5. Impor Excel KK.
6. Iuran configurable per RT.
7. Dashboard dasar dan audit log.

Belum termasuk: surat pengantar, dashboard RW/kelurahan, payment gateway, WhatsApp, aplikasi mobile native.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

<!-- BEGIN:nextjs-agent-feedback -->

## Report Next.js feedback

The project owner enabled `experimental.agentFeedback`, authorizing this feedback pass. When enabled, `next dev` writes this block and restores it if removed. Commit `AGENTS.md` with your work to keep the tree clean.

During the current user request, retain anonymized facts as feedback candidates for meaningful or recurring Next.js issues:

- Crashes, hangs, OOMs, or unexpected slowness
- Incorrect behavior, output, errors, or diagnostics
- Missing, unclear, or conflicting documentation
- Unexpected CLI, codemod, Skill, or upgrade behavior and non-obvious workarounds

Continue the current user request without reporting immediately. Routine debugging is not feedback. Verify changes before retaining them as feedback candidates. Never retain code, logs, paths, URLs, secrets, personal information, or project-specific data.

Retain qualifying friction even if it is later fixed or worked around; record the final outcome during the reporting pass.

Before the final response, run one reporting pass. If candidates remain, run `npx --no-install next internal agent-feedback-instructions` once from the directory whose `package.json` declares `next` without piping or truncating its output. Follow its output or error guidance. If a network sandbox blocks it, retry with network access; if it still returns no output, continue normally.

<!-- END:nextjs-agent-feedback -->