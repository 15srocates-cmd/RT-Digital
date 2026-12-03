/**
 * Script lokal untuk memvalidasi & mengimpor file Excel KK asli ke staging database lokal.
 * Dijalankan 100% di mesin lokal pengguna agar data penduduk asli (NIK/No. KK) tidak pernah dikirim ke cloud/AI.
 *
 * Pemakaian:
 *   npm run impor:kk-lokal -- "C:\path\ke\file.xlsx"            (masukkan ke staging -> buka pratinjau di browser)
 *   npm run impor:kk-lokal -- "C:\path\ke\file.xlsx" --dry-run  (hanya cek parsing & validasi, tanpa menulis ke DB)
 */

import fs from "node:fs/promises";
import path from "node:path";
import {
  JenisImport,
  OrgType,
  Prisma,
  PrismaClient,
  StatusBarisImport,
  StatusImport,
} from "@prisma/client";
import { parseKkWorkbookFromFile } from "../lib/services/import-kk-parser";

const prisma = new PrismaClient();

async function main() {
  const args = process.argv.slice(2);
  const dryRun = args.includes("--dry-run");
  const fileArg = args.find((a) => !a.startsWith("--"));

  if (!fileArg) {
    console.error(
      'Pemakaian: npm run impor:kk-lokal -- "C:\\Users\\...\\nama_file.xlsx" [--dry-run]'
    );
    process.exitCode = 1;
    return;
  }

  const resolvedPath = path.resolve(fileArg);
  const stat = await fs.stat(resolvedPath).catch(() => null);
  if (!stat || !stat.isFile()) {
    console.error(`File tidak ditemukan: ${resolvedPath}`);
    process.exitCode = 1;
    return;
  }

  if (!resolvedPath.toLowerCase().endsWith(".xlsx")) {
    console.error("File harus berformat .xlsx");
    process.exitCode = 1;
    return;
  }

  // Ambil RT pilot (RT 005) atau RT aktif pertama
  const targetRt =
    (await prisma.orgUnit.findFirst({
      where: { type: OrgType.RT, kode: "005", aktif: true },
      include: { parent: { select: { kode: true, nama: true } } },
    })) ??
    (await prisma.orgUnit.findFirst({
      where: { type: OrgType.RT, aktif: true },
      include: { parent: { select: { kode: true, nama: true } } },
    }));

  if (!targetRt) {
    console.error("Unit RT aktif belum ditemukan. Jalankan `npm run db:seed` terlebih dahulu.");
    process.exitCode = 1;
    return;
  }

  console.log(`Membaca file lokal: ${path.basename(resolvedPath)}`);
  console.log(`Target wilayah: ${targetRt.nama} / ${targetRt.parent?.nama ?? "-"}`);

  const parsed = await parseKkWorkbookFromFile(resolvedPath, {
    rtKode: targetRt.kode,
    rwKode: targetRt.parent?.kode ?? null,
  });

  // Cek duplikat terhadap DB (tanpa mencetak NIK lengkap ke log!)
  const candidateNoKKs = Array.from(
    new Set(
      parsed.groups.map((g) => g.noKK).filter((v): v is string => Boolean(v))
    )
  );
  const candidateNiks = Array.from(
    new Set(
      parsed.groups
        .flatMap((g) => g.anggota.map((m) => m.nik))
        .filter((v): v is string => Boolean(v))
    )
  );

  const [existingKKs, existingNiks] = await Promise.all([
    candidateNoKKs.length > 0
      ? prisma.keluarga.findMany({
          where: { noKK: { in: candidateNoKKs } },
          select: { noKK: true },
        })
      : Promise.resolve([]),
    candidateNiks.length > 0
      ? prisma.warga.findMany({
          where: { nik: { in: candidateNiks } },
          select: { nik: true },
        })
      : Promise.resolve([]),
  ]);

  const existingKKSet = new Set(
    existingKKs.map((k) => k.noKK).filter((v): v is string => Boolean(v))
  );
  const existingNikSet = new Set(
    existingNiks.map((w) => w.nik).filter((v): v is string => Boolean(v))
  );

  for (const group of parsed.groups) {
    if (group.noKK && existingKKSet.has(group.noKK)) {
      group.errors.push("No. KK sudah terdaftar di database.");
    }
    for (const member of group.anggota) {
      if (member.nik && existingNikSet.has(member.nik)) {
        const msg = `Baris ${member.nomorBaris}: NIK warga sudah terdaftar di database.`;
        member.errors.push(msg);
        group.errors.push(msg);
      }
    }
  }

  const kkGroups = parsed.groups.filter((g) => g.sourceType === "KK");
  const verGroups = parsed.groups.filter((g) => g.sourceType === "VERIFIKASI");
  const totalJiwa = kkGroups.reduce((s, g) => s + g.anggota.length, 0);
  const tanpaNik = kkGroups.reduce(
    (s, g) => s + g.anggota.filter((m) => !m.nik).length,
    0
  );
  const validCount = parsed.groups.filter((g) => g.errors.length === 0).length;
  const errorCount = parsed.groups.length - validCount;

  console.log("\n=== RINGKASAN PEMBACAAN EXCEL ===");
  console.log(`Sheet utama     : ${parsed.mainSheetName} (header baris ${parsed.headerRowNumber})`);
  console.log(`Sheet verifikasi: ${parsed.verifikasiSheetName ?? "Tidak ada"}`);
  console.log(`Kolom terdeteksi: ${parsed.columnMappings.map((c) => c.label).join(", ")}`);
  console.log(`Total KK utama  : ${kkGroups.length} KK (${totalJiwa} jiwa, ${tanpaNik} tanpa NIK)`);
  console.log(`Total Verifikasi: ${verGroups.length} KK luar wilayah`);
  console.log(`Valid / Error   : ${validCount} valid, ${errorCount} error`);

  if (errorCount > 0) {
    console.log("\nDaftar baris dengan error validasi (tanpa data pribadi):");
    for (const g of parsed.groups.filter((x) => x.errors.length > 0)) {
      console.log(
        `- [${g.sheetName} baris ${g.nomorBarisMulai}]: ${g.errors.join(" | ")}`
      );
    }
  }

  if (dryRun) {
    console.log("\nMode --dry-run selesai. Tidak ada data yang ditulis ke database.");
    return;
  }

  const actor = await prisma.user.findFirst({
    where: {
      aktif: true,
      roles: {
        some: {
          aktif: true,
          role: { in: ["KETUA_RT", "SEKRETARIS_RT", "SUPER_ADMIN"] },
        },
      },
    },
    select: { id: true },
  });

  const safeName = path
    .basename(resolvedPath)
    .replace(/[^a-zA-Z0-9._-]/g, "_")
    .slice(0, 120);

  const batch = await prisma.$transaction(async (tx) => {
    const createdBatch = await tx.importBatch.create({
      data: {
        orgUnitId: targetRt.id,
        jenis: JenisImport.KK,
        namaFile: safeName,
        status:
          errorCount === 0 ? StatusImport.SIAP_KOMIT : StatusImport.VALIDASI,
        totalBaris: parsed.groups.length,
        berhasil: validCount,
        gagal: errorCount,
        dibuatOlehId: actor?.id ?? null,
      },
    });

    await tx.importRow.createMany({
      data: parsed.groups.map((group, idx) => ({
        batchId: createdBatch.id,
        nomorBaris: group.nomorBarisMulai,
        data: {
          group,
          ...(idx === 0
            ? {
                meta: {
                  mainSheetName: parsed.mainSheetName,
                  verifikasiSheetName: parsed.verifikasiSheetName,
                  headerRowNumber: parsed.headerRowNumber,
                  columnMappings: parsed.columnMappings,
                },
              }
            : {}),
        } as unknown as Prisma.InputJsonValue,
        status:
          group.errors.length === 0
            ? StatusBarisImport.VALID
            : StatusBarisImport.TIDAK_VALID,
        pesan:
          group.errors.length > 0
            ? group.errors.join(" | ")
            : group.warnings.length > 0
              ? group.warnings.join(" | ")
              : null,
      })),
    });

    await tx.auditLog.create({
      data: {
        actorId: actor?.id ?? null,
        orgUnitId: targetRt.id,
        aksi: "IMPORT",
        entitas: "ImportBatch",
        entitasId: createdBatch.id,
        sesudah: {
          tahap: "STAGING_CLI_LOKAL",
          namaFile: safeName,
          totalGrup: parsed.groups.length,
          valid: validCount,
          gagal: errorCount,
        },
      },
    });

    return createdBatch;
  });

  console.log("\n✓ Staging batch berhasil dibuat di database lokal!");
  console.log(`Buka pratinjau & komit di browser: http://localhost:3050/impor/${batch.id}`);
}

main()
  .catch((err) => {
    console.error("Gagal memproses impor lokal:", err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
