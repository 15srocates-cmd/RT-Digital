# RT Digital

Aplikasi web pengelolaan data rumah, Kartu Keluarga (KK), warga, dan iuran Rukun Tetangga (RT) dengan struktur organisasi hierarkis (`Kota → Kecamatan → Kelurahan → RW → RT`).

Dokumen spesifikasi lengkap berada di folder `docs/`.

## Stack

- Next.js 16.5 (App Router, Turbopack, Cache Components)
- TypeScript & Tailwind CSS v4
- Prisma ORM & PostgreSQL 16
- Auth sesi JWT HttpOnly (`jose`) & password hashing (`bcryptjs`)
- Validasi `zod`

## Setup Lokal

1. Salin `.env.example` menjadi `.env` dan sesuaikan `DATABASE_URL` serta `SESSION_SECRET` (acak, minimal 32 karakter).
2. Jalankan PostgreSQL (misalnya via Docker Compose):

```bash
docker compose up -d
```

3. Pasang dependensi (jika belum) dan generate Prisma Client:

```bash
npm install
npm run db:generate
```

4. Jalankan migrasi database (mencakup migrasi awal `init` dan migrasi SQL manual `constraints` dari `prisma/sql/constraints.sql`):

```bash
npx prisma migrate deploy
```

> Untuk pengembangan dengan pembuatan migrasi baru, gunakan `npx prisma migrate dev --name <nama-migrasi>`.

5. Jalankan seed wilayah pilot dan akun demo:

```bash
npm run db:seed
```

6. Jalankan server pengembangan:

```bash
npm run dev
```

Buka `http://localhost:3000`.

## Wilayah Pilot (Seed)

```text
Kota Sukabumi (3272)
└─ Kecamatan Cibeureum (CIBEUREUM)
   └─ Kelurahan Babakan (BABAKAN)
      └─ RW 009 (009)
         └─ RT 005 (005)
```

## Akun Demo (Hanya untuk Pengembangan Lokal)

> **PERINGATAN:** Akun di bawah ini bersifat sintetis untuk pengembangan dan pengujian lokal. **Jangan pernah digunakan di lingkungan produksi.**

| Peran | Cakupan | Email | No. HP | Kata Sandi Default |
|---|---|---|---|---|
| `SUPER_ADMIN` | Kota Sukabumi | `admin@rtdigital.local` | `081100000001` | `AdminRT#2026` |
| `KETUA_RT` | RT 005 | `ketua.rt005@rtdigital.local` | `081100000002` | `KetuaRT#2026` |
| `SEKRETARIS_RT` | RT 005 | `sekretaris.rt005@rtdigital.local` | `081100000003` | `Sekretaris#2026` |
| `BENDAHARA_RT` | RT 005 | `bendahara.rt005@rtdigital.local` | `081100000004` | `Bendahara#2026` |
| `WARGA` | Keluarga sendiri (RT 005) | `warga.rt005@rtdigital.local` | `081100000005` | `WargaRT#2026` |

## Perintah Penting

```bash
npm run dev          # Jalankan server pengembangan Next.js
npm run lint         # Jalankan ESLint
npm run build        # Build produksi Next.js
npm run db:generate  # Generate Prisma Client
npm run db:migrate   # Jalankan prisma migrate dev
npm run db:deploy    # Terapkan migrasi yang ada (termasuk constraints)
npm run db:seed      # Seed OrgUnit pilot dan akun demo
```
