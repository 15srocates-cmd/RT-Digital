import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import {
  JenisDomisili,
  JenisImport,
  Prisma,
  Role,
  StatusBarisImport,
  StatusData,
  StatusHunian,
  StatusImport,
  StatusWilayah,
} from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { parseUtcDate } from "@/lib/utils/format";
import { maskNik, maskNoKK, sanitizeAuditData } from "@/lib/utils/privacy";
import { recalculateRumahStatus } from "./hunian";
import {
  parseKkWorkbookFromFile,
  type DetectedColumnMapping,
  type ParsedStagedGroup,
} from "./import-kk-parser";
import { resolveTargetRtOrgUnit } from "./org";

export const IMPORT_ALLOWED_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export const MAX_IMPORT_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const TEMP_UPLOAD_DIR = path.join(process.cwd(), ".uploads-tmp");

export function canAccessImport(user: AuthUser): boolean {
  return hasAnyRole(user, IMPORT_ALLOWED_ROLES);
}

function sanitizeFileName(rawName: string): string {
  const base = path.basename(rawName).replace(/[^a-zA-Z0-9._-]/g, "_");
  return base.slice(0, 120) || "impor_kk.xlsx";
}

function isXlsxSignature(buffer: Buffer): boolean {
  return (
    buffer.length >= 4 &&
    buffer[0] === 0x50 &&
    buffer[1] === 0x4b &&
    buffer[2] === 0x03 &&
    buffer[3] === 0x04
  );
}

interface StoredImportRowPayload {
  group: ParsedStagedGroup;
  meta?: {
    mainSheetName: string;
    verifikasiSheetName: string | null;
    headerRowNumber: number;
    columnMappings: DetectedColumnMapping[];
  };
}

function computeWargaStatus(member: {
  nik: string | null;
  nama: string;
  jenisKelamin: string | null;
  tanggalLahir: string | null;
}): StatusData {
  if (
    member.nik &&
    /^\d{16}$/.test(member.nik) &&
    member.nama.trim().length >= 2 &&
    member.jenisKelamin &&
    member.tanggalLahir
  ) {
    return StatusData.LENGKAP;
  }
  return StatusData.SEBAGIAN;
}

export async function listImportBatchesForUser(user: AuthUser) {
  if (!canAccessImport(user)) {
    throw new AuthError("Anda tidak memiliki akses ke fitur impor.", 403);
  }

  return prisma.importBatch.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
    },
    select: {
      id: true,
      jenis: true,
      namaFile: true,
      status: true,
      totalBaris: true,
      berhasil: true,
      gagal: true,
      createdAt: true,
      orgUnit: { select: { id: true, nama: true } },
      dibuatOleh: { select: { nama: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });
}

export async function stageKkImportFromBuffer(
  user: AuthUser,
  input: {
    fileName: string;
    buffer: Buffer;
    requestedOrgUnitId?: string;
  }
) {
  if (!canAccessImport(user)) {
    throw new AuthError("Anda tidak memiliki izin mengimpor data KK.", 403);
  }

  const safeName = sanitizeFileName(input.fileName);
  if (!safeName.toLowerCase().endsWith(".xlsx")) {
    throw new Error("Format file tidak didukung. Gunakan file Excel (.xlsx).");
  }
  if (input.buffer.length === 0) {
    throw new Error("File Excel kosong.");
  }
  if (input.buffer.length > MAX_IMPORT_FILE_BYTES) {
    throw new Error("Ukuran file melebihi batas maksimal 10 MB.");
  }
  if (!isXlsxSignature(input.buffer)) {
    throw new Error("File bukan dokumen .xlsx yang valid atau rusak.");
  }

  const targetRt = await resolveTargetRtOrgUnit(
    user,
    IMPORT_ALLOWED_ROLES,
    input.requestedOrgUnitId
  );

  // Cari kode RW induk untuk validasi luar wilayah
  const rtWithParent = await prisma.orgUnit.findUnique({
    where: { id: targetRt.id },
    select: {
      kode: true,
      parent: { select: { kode: true } },
    },
  });

  await fs.mkdir(TEMP_UPLOAD_DIR, { recursive: true });
  const tempPath = path.join(
    TEMP_UPLOAD_DIR,
    `${crypto.randomUUID()}.xlsx`
  );

  let parsed;
  try {
    await fs.writeFile(tempPath, input.buffer);
    parsed = await parseKkWorkbookFromFile(tempPath, {
      rtKode: rtWithParent?.kode ?? targetRt.kode,
      rwKode: rtWithParent?.parent?.kode ?? null,
    });
  } finally {
    // File asli langsung dihapus setelah diproses ke staging
    await fs.unlink(tempPath).catch(() => undefined);
  }

  if (parsed.groups.length === 0) {
    throw new Error("Tidak ditemukan baris data KK pada file Excel tersebut.");
  }

  // Cek duplikat No. KK & NIK terhadap database yang sudah ada
  const candidateNoKKs = Array.from(
    new Set(
      parsed.groups
        .map((g) => g.noKK)
        .filter((v): v is string => Boolean(v))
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
        const msg = `Baris ${member.nomorBaris}: NIK warga (${member.nama}) sudah terdaftar di database.`;
        member.errors.push(msg);
        group.errors.push(msg);
      }
    }
  }

  const validCount = parsed.groups.filter((g) => g.errors.length === 0).length;
  const invalidCount = parsed.groups.length - validCount;
  const initialStatus =
    invalidCount === 0 ? StatusImport.SIAP_KOMIT : StatusImport.VALIDASI;

  return prisma.$transaction(async (tx) => {
    const batch = await tx.importBatch.create({
      data: {
        orgUnitId: targetRt.id,
        jenis: JenisImport.KK,
        namaFile: safeName,
        status: initialStatus,
        totalBaris: parsed.groups.length,
        berhasil: validCount,
        gagal: invalidCount,
        dibuatOlehId: user.id,
      },
    });

    await tx.importRow.createMany({
      data: parsed.groups.map((group, idx) => {
        const payload: StoredImportRowPayload = {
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
        };

        return {
          batchId: batch.id,
          nomorBaris: group.nomorBarisMulai,
          data: payload as unknown as Prisma.InputJsonValue,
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
        };
      }),
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "IMPORT",
        entitas: "ImportBatch",
        entitasId: batch.id,
        sesudah: sanitizeAuditData({
          tahap: "STAGING",
          namaFile: safeName,
          totalGrup: parsed.groups.length,
          valid: validCount,
          gagal: invalidCount,
        }),
      },
    });

    return batch;
  });
}

export interface StagedPreviewMember {
  nomorBaris: number;
  nama: string;
  nikMasked: string;
  hasNik: boolean;
  jenisKelamin: string | null;
  tanggalLahir: string | null;
  hubunganKeluarga: string | null;
  pekerjaan: string | null;
  warnings: string[];
  errors: string[];
}

export interface StagedPreviewGroup {
  rowId: string;
  rowStatus: StatusBarisImport;
  targetId: string | null;
  sourceType: "KK" | "VERIFIKASI";
  sheetName: string;
  nomorBarisMulai: number;
  noKKMasked: string;
  hasNoKK: boolean;
  namaKepalaKeluarga: string;
  rtAsal: string | null;
  rwAsal: string | null;
  statusWilayah: StatusWilayah;
  catatan: string | null;
  jumlahAnggota: number;
  jumlahTanpaNik: number;
  warnings: string[];
  errors: string[];
  anggota: StagedPreviewMember[];
}

export async function getImportBatchDetailForUser(
  user: AuthUser,
  batchId: string
) {
  if (!canAccessImport(user)) {
    throw new AuthError("Anda tidak memiliki akses ke fitur impor.", 403);
  }

  const batch = await prisma.importBatch.findUnique({
    where: { id: batchId },
    select: {
      id: true,
      orgUnitId: true,
      jenis: true,
      namaFile: true,
      status: true,
      totalBaris: true,
      berhasil: true,
      gagal: true,
      createdAt: true,
      updatedAt: true,
      orgUnit: { select: { id: true, nama: true } },
      dibuatOleh: { select: { nama: true } },
      baris: {
        orderBy: [{ nomorBaris: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          nomorBaris: true,
          data: true,
          status: true,
          pesan: true,
          targetId: true,
        },
      },
    },
  });

  if (!batch) {
    return null;
  }

  await requireOrgAccess(batch.orgUnitId, IMPORT_ALLOWED_ROLES, {
    redirectOnFail: true,
  });

  let meta: StoredImportRowPayload["meta"] | null = null;
  const groups: StagedPreviewGroup[] = [];

  for (const row of batch.baris) {
    const payload = row.data as unknown as StoredImportRowPayload;
    if (payload.meta && !meta) {
      meta = payload.meta;
    }
    const g = payload.group;
    const jumlahTanpaNik = g.anggota.filter((m) => !m.nik).length;

    groups.push({
      rowId: row.id,
      rowStatus: row.status,
      targetId: row.targetId,
      sourceType: g.sourceType,
      sheetName: g.sheetName,
      nomorBarisMulai: g.nomorBarisMulai,
      noKKMasked: maskNoKK(g.noKK),
      hasNoKK: Boolean(g.noKK),
      namaKepalaKeluarga: g.namaKepalaKeluarga,
      rtAsal: g.rtAsal,
      rwAsal: g.rwAsal,
      statusWilayah: g.statusWilayah,
      catatan: g.catatan,
      jumlahAnggota: g.anggota.length,
      jumlahTanpaNik,
      warnings: g.warnings,
      errors: g.errors,
      anggota: g.anggota.map((m) => ({
        nomorBaris: m.nomorBaris,
        nama: m.nama,
        nikMasked: maskNik(m.nik),
        hasNik: Boolean(m.nik),
        jenisKelamin: m.jenisKelamin,
        tanggalLahir: m.tanggalLahir,
        hubunganKeluarga: m.hubunganKeluarga,
        pekerjaan: m.pekerjaan,
        warnings: m.warnings,
        errors: m.errors,
      })),
    });
  }

  const totalKK = groups.filter((g) => g.sourceType === "KK").length;
  const totalVerifikasi = groups.filter(
    (g) => g.sourceType === "VERIFIKASI"
  ).length;
  const totalJiwa = groups.reduce((sum, g) => sum + g.jumlahAnggota, 0);
  const totalTanpaNik = groups.reduce((sum, g) => sum + g.jumlahTanpaNik, 0);
  const validGroups = groups.filter((g) => g.errors.length === 0).length;
  const warningGroups = groups.filter(
    (g) => g.errors.length === 0 && g.warnings.length > 0
  ).length;
  const errorGroups = groups.filter((g) => g.errors.length > 0).length;

  return {
    id: batch.id,
    orgUnitId: batch.orgUnitId,
    orgUnit: batch.orgUnit,
    namaFile: batch.namaFile,
    status: batch.status,
    createdAt: batch.createdAt,
    dibuatOleh: batch.dibuatOleh,
    meta,
    summary: {
      totalKK,
      totalVerifikasi,
      totalJiwa,
      totalTanpaNik,
      validGroups,
      warningGroups,
      errorGroups,
    },
    groups,
  };
}

export interface CommitPlacementOption {
  rumahId: string;
  jenisDomisili: JenisDomisili;
  mulai: string;
}

export async function commitImportBatch(
  user: AuthUser,
  input: {
    batchId: string;
    placements?: Record<string, CommitPlacementOption>;
    skipInvalidRows?: boolean;
  }
) {
  const batch = await prisma.importBatch.findUnique({
    where: { id: input.batchId },
    select: {
      id: true,
      orgUnitId: true,
      namaFile: true,
      status: true,
      baris: {
        orderBy: [{ nomorBaris: "asc" }, { createdAt: "asc" }],
        select: {
          id: true,
          status: true,
          data: true,
        },
      },
    },
  });

  if (!batch) {
    throw new Error("Batch impor tidak ditemukan.");
  }

  await requireOrgAccess(batch.orgUnitId, IMPORT_ALLOWED_ROLES);

  if (batch.status === StatusImport.SELESAI) {
    throw new Error("Batch impor ini sudah pernah dikomit.");
  }
  if (batch.status === StatusImport.GAGAL) {
    throw new Error("Batch impor ini sudah dibatalkan.");
  }

  const invalidRows = batch.baris.filter(
    (r) => r.status === StatusBarisImport.TIDAK_VALID
  );
  if (invalidRows.length > 0 && !input.skipInvalidRows) {
    throw new Error(
      `Terdapat ${invalidRows.length} grup dengan error validasi. Perbaiki di Excel atau centang opsi abaikan baris error.`
    );
  }

  const validRows = batch.baris.filter(
    (r) => r.status === StatusBarisImport.VALID
  );
  if (validRows.length === 0) {
    throw new Error("Tidak ada baris valid yang dapat dikomit.");
  }

  const placements = input.placements ?? {};

  return prisma.$transaction(async (tx) => {
    const touchedRumahIds = new Set<string>();
    let committedKK = 0;
    let committedVerifikasi = 0;
    let committedWarga = 0;
    let linkedHunian = 0;

    for (const row of validRows) {
      const payload = row.data as unknown as StoredImportRowPayload;
      const g = payload.group;

      if (g.noKK) {
        const dupKK = await tx.keluarga.findUnique({
          where: { noKK: g.noKK },
          select: { id: true },
        });
        if (dupKK) {
          throw new Error(
            `Komit dibatalkan: No. KK untuk ${g.namaKepalaKeluarga} sudah terdaftar di database.`
          );
        }
      }

      if (g.sourceType === "VERIFIKASI") {
        // Data sheet Verifikasi: simpan sebagai LUAR_WILAYAH tanpa Warga & tanpa Hunian
        const createdLuar = await tx.keluarga.create({
          data: {
            orgUnitId: batch.orgUnitId,
            noKK: g.noKK,
            namaKepalaKeluarga: g.namaKepalaKeluarga,
            rtAsal: g.rtAsal,
            rwAsal: g.rwAsal,
            statusWilayah: StatusWilayah.LUAR_WILAYAH,
            statusData: StatusData.SEBAGIAN,
            catatan: g.catatan,
          },
        });

        await tx.importRow.update({
          where: { id: row.id },
          data: {
            status: StatusBarisImport.DIKOMIT,
            targetId: createdLuar.id,
          },
        });

        committedVerifikasi += 1;
        continue;
      }

      // Cek ulang NIK unik sebelum insert
      const memberNiks = g.anggota
        .map((m) => m.nik)
        .filter((v): v is string => Boolean(v));
      if (memberNiks.length > 0) {
        const dupNik = await tx.warga.findFirst({
          where: { nik: { in: memberNiks } },
          select: { id: true },
        });
        if (dupNik) {
          throw new Error(
            `Komit dibatalkan: salah satu NIK pada KK ${g.namaKepalaKeluarga} sudah terdaftar di database.`
          );
        }
      }

      const placement = placements[row.id];
      const memberStatuses = g.anggota.map((m) => computeWargaStatus(m));
      const kepala =
        g.anggota.find((m) => m.isKepala) ?? g.anggota[0];
      const kkStatusData: StatusData =
        g.noKK &&
        /^\d{16}$/.test(g.noKK) &&
        kepala?.nik &&
        /^\d{16}$/.test(kepala.nik) &&
        memberStatuses.every((s) => s === StatusData.LENGKAP)
          ? StatusData.LENGKAP
          : StatusData.SEBAGIAN;

      const createdKK = await tx.keluarga.create({
        data: {
          orgUnitId: batch.orgUnitId,
          noKK: g.noKK,
          namaKepalaKeluarga: g.namaKepalaKeluarga,
          rtAsal: g.rtAsal,
          rwAsal: g.rwAsal,
          statusWilayah: placement?.rumahId
            ? StatusWilayah.DALAM_WILAYAH
            : g.statusWilayah,
          statusData: kkStatusData,
          catatan: g.catatan,
        },
      });

      for (let i = 0; i < g.anggota.length; i += 1) {
        const m = g.anggota[i];
        await tx.warga.create({
          data: {
            keluargaId: createdKK.id,
            nik: m.nik,
            nama: m.nama,
            jenisKelamin: m.jenisKelamin,
            tempatLahir: m.tempatLahir,
            tanggalLahir: parseUtcDate(m.tanggalLahir),
            agama: m.agama,
            pendidikan: m.pendidikan,
            pekerjaan: m.pekerjaan,
            kewarganegaraan: m.kewarganegaraan,
            hubunganKeluarga: m.hubunganKeluarga,
            tempatAsal: m.tempatAsal,
            statusData: memberStatuses[i],
          },
        });
        committedWarga += 1;
      }

      // Penautan rumah opsional saat impor
      if (placement && placement.rumahId) {
        const mulaiDate = parseUtcDate(placement.mulai);
        if (!mulaiDate) {
          throw new Error(
            `Tanggal mulai tinggal tidak valid untuk KK ${g.namaKepalaKeluarga}.`
          );
        }

        const rumah = await tx.rumah.findFirst({
          where: {
            id: placement.rumahId,
            orgUnitId: batch.orgUnitId,
            aktif: true,
          },
          select: { id: true },
        });
        if (!rumah) {
          throw new Error(
            `Rumah yang dipilih untuk KK ${g.namaKepalaKeluarga} tidak valid atau bukan milik RT ini.`
          );
        }

        await tx.hunian.create({
          data: {
            rumahId: rumah.id,
            keluargaId: createdKK.id,
            jenisDomisili: placement.jenisDomisili,
            mulai: mulaiDate,
            status: StatusHunian.AKTIF,
          },
        });

        touchedRumahIds.add(rumah.id);
        linkedHunian += 1;
      }

      await tx.importRow.update({
        where: { id: row.id },
        data: {
          status: StatusBarisImport.DIKOMIT,
          targetId: createdKK.id,
        },
      });

      committedKK += 1;
    }

    for (const rumahId of touchedRumahIds) {
      await recalculateRumahStatus(tx, rumahId);
    }

    await tx.importBatch.update({
      where: { id: batch.id },
      data: {
        status: StatusImport.SELESAI,
        berhasil: committedKK + committedVerifikasi,
        gagal: invalidRows.length,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: batch.orgUnitId,
        aksi: "IMPORT",
        entitas: "ImportBatch",
        entitasId: batch.id,
        sesudah: sanitizeAuditData({
          tahap: "KOMIT",
          namaFile: batch.namaFile,
          committedKK,
          committedVerifikasi,
          committedWarga,
          linkedHunian,
          skippedInvalid: invalidRows.length,
        }),
      },
    });

    return {
      committedKK,
      committedVerifikasi,
      committedWarga,
      linkedHunian,
      skippedInvalid: invalidRows.length,
    };
  });
}

export async function cancelImportBatch(user: AuthUser, batchId: string) {
  const batch = await prisma.importBatch.findUnique({
    where: { id: batchId },
    select: {
      id: true,
      orgUnitId: true,
      namaFile: true,
      status: true,
    },
  });

  if (!batch) {
    throw new Error("Batch impor tidak ditemukan.");
  }

  await requireOrgAccess(batch.orgUnitId, IMPORT_ALLOWED_ROLES);

  if (batch.status === StatusImport.SELESAI) {
    throw new Error("Batch impor yang sudah dikomit tidak dapat dibatalkan.");
  }

  await prisma.$transaction(async (tx) => {
    await tx.importBatch.update({
      where: { id: batch.id },
      data: { status: StatusImport.GAGAL },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: batch.orgUnitId,
        aksi: "IMPORT",
        entitas: "ImportBatch",
        entitasId: batch.id,
        sebelum: { status: batch.status },
        sesudah: { status: StatusImport.GAGAL, dibatalkan: true },
      },
    });
  });
}
