import { Prisma, Role } from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { parseUtcDate } from "@/lib/utils/format";
import { sanitizeAuditData } from "@/lib/utils/privacy";
import type {
  CreateJenisIuranInput,
  CreatePengecualianInput,
  UpsertNilaiObjekInput,
} from "@/lib/validation/iuran";
import { resolveTargetRtOrgUnit } from "./org";

export const IURAN_READ_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN_KOTA,
  Role.OPERATOR_KELURAHAN,
  Role.KETUA_RW,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
  Role.BENDAHARA_RT,
];

export const IURAN_WRITE_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.BENDAHARA_RT,
];

export function canReadIuran(user: AuthUser): boolean {
  return hasAnyRole(user, IURAN_READ_ROLES);
}

export function canManageIuran(user: AuthUser): boolean {
  return hasAnyRole(user, IURAN_WRITE_ROLES);
}

export async function listJenisIuranForUser(user: AuthUser) {
  if (!canReadIuran(user)) {
    throw new AuthError("Anda tidak memiliki akses ke daftar jenis iuran.", 403);
  }

  return prisma.jenisIuran.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
    },
    select: {
      id: true,
      orgUnitId: true,
      nama: true,
      objek: true,
      metodeHitung: true,
      nominalDefault: true,
      persentase: true,
      dasarPersentase: true,
      jenisDasarId: true,
      jenisDasar: { select: { id: true, nama: true } },
      periode: true,
      aktifDari: true,
      aktifSampai: true,
      catatan: true,
      orgUnit: { select: { id: true, nama: true } },
      _count: {
        select: {
          tagihan: true,
          nilaiObjek: true,
          pengecualian: true,
        },
      },
      nilaiObjek: {
        select: {
          id: true,
          nominal: true,
          rumahId: true,
          keluargaId: true,
          rumah: { select: { id: true, kode: true, alamat: true } },
          keluarga: { select: { id: true, namaKepalaKeluarga: true } },
        },
        orderBy: { createdAt: "desc" },
      },
      pengecualian: {
        select: {
          id: true,
          alasan: true,
          mulai: true,
          selesai: true,
          rumahId: true,
          keluargaId: true,
          rumah: { select: { id: true, kode: true, alamat: true } },
          keluarga: { select: { id: true, namaKepalaKeluarga: true } },
          disetujuiOleh: { select: { nama: true } },
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: [{ aktifDari: "desc" }, { nama: "asc" }],
  });
}

export async function createJenisIuran(
  user: AuthUser,
  input: CreateJenisIuranInput
) {
  const targetRt = await resolveTargetRtOrgUnit(
    user,
    IURAN_WRITE_ROLES,
    input.orgUnitId
  );

  const aktifDari = parseUtcDate(input.aktifDari);
  const aktifSampai = parseUtcDate(input.aktifSampai);
  if (!aktifDari) {
    throw new Error("Tanggal mulai berlaku tidak valid.");
  }
  if (aktifSampai && aktifSampai < aktifDari) {
    throw new Error(
      "Tanggal berakhir tidak boleh lebih awal dari tanggal mulai berlaku."
    );
  }

  if (input.jenisDasarId) {
    const dasar = await prisma.jenisIuran.findFirst({
      where: { id: input.jenisDasarId, orgUnitId: targetRt.id },
      select: { id: true },
    });
    if (!dasar) {
      throw new Error(
        "Jenis iuran dasar tidak ditemukan pada RT yang sama."
      );
    }
  }

  const duplicate = await prisma.jenisIuran.findUnique({
    where: {
      orgUnitId_nama_aktifDari: {
        orgUnitId: targetRt.id,
        nama: input.nama,
        aktifDari,
      },
    },
    select: { id: true },
  });

  if (duplicate) {
    throw new Error(
      "Jenis iuran dengan nama dan tanggal mulai berlaku yang sama sudah ada di RT ini."
    );
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.jenisIuran.create({
      data: {
        orgUnitId: targetRt.id,
        nama: input.nama,
        objek: input.objek,
        metodeHitung: input.metodeHitung,
        nominalDefault: input.nominalDefault,
        persentase:
          input.persentase !== null
            ? new Prisma.Decimal(input.persentase.toFixed(2))
            : null,
        dasarPersentase: input.dasarPersentase,
        jenisDasarId: input.jenisDasarId,
        periode: input.periode,
        aktifDari,
        aktifSampai,
        catatan: input.catatan,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "CREATE",
        entitas: "JenisIuran",
        entitasId: created.id,
        sesudah: sanitizeAuditData({
          nama: created.nama,
          objek: created.objek,
          metodeHitung: created.metodeHitung,
          nominalDefault: created.nominalDefault,
          persentase: created.persentase?.toString() ?? null,
          dasarPersentase: created.dasarPersentase,
          periode: created.periode,
        }),
      },
    });

    return created;
  });
}

async function assertObjectWithinJenisOrg(
  jenisOrgUnitId: string,
  rumahId: string | null,
  keluargaId: string | null
) {
  if (rumahId) {
    const rumah = await prisma.rumah.findFirst({
      where: { id: rumahId, orgUnitId: jenisOrgUnitId, aktif: true },
      select: { id: true },
    });
    if (!rumah) {
      throw new Error(
        "Rumah yang dipilih tidak berada dalam cakupan RT jenis iuran ini."
      );
    }
  }

  if (keluargaId) {
    const keluarga = await prisma.keluarga.findFirst({
      where: { id: keluargaId, orgUnitId: jenisOrgUnitId },
      select: { id: true },
    });
    if (!keluarga) {
      throw new Error(
        "KK yang dipilih tidak berada dalam cakupan RT jenis iuran ini."
      );
    }
  }
}

export async function upsertNilaiIuranObjek(
  user: AuthUser,
  input: UpsertNilaiObjekInput
) {
  const jenis = await prisma.jenisIuran.findUnique({
    where: { id: input.jenisIuranId },
    select: { id: true, orgUnitId: true, nama: true },
  });

  if (!jenis) {
    throw new Error("Jenis iuran tidak ditemukan.");
  }

  await requireOrgAccess(jenis.orgUnitId, IURAN_WRITE_ROLES);
  await assertObjectWithinJenisOrg(
    jenis.orgUnitId,
    input.rumahId,
    input.keluargaId
  );

  return prisma.$transaction(async (tx) => {
    const existing = await tx.nilaiIuranObjek.findFirst({
      where: {
        jenisIuranId: jenis.id,
        rumahId: input.rumahId,
        keluargaId: input.keluargaId,
      },
      select: { id: true, nominal: true },
    });

    const saved = existing
      ? await tx.nilaiIuranObjek.update({
          where: { id: existing.id },
          data: { nominal: input.nominal },
        })
      : await tx.nilaiIuranObjek.create({
          data: {
            jenisIuranId: jenis.id,
            rumahId: input.rumahId,
            keluargaId: input.keluargaId,
            nominal: input.nominal,
          },
        });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: jenis.orgUnitId,
        aksi: existing ? "UPDATE" : "CREATE",
        entitas: "NilaiIuranObjek",
        entitasId: saved.id,
        sebelum: existing ? { nominal: existing.nominal } : undefined,
        sesudah: {
          jenisIuranNama: jenis.nama,
          rumahId: input.rumahId,
          keluargaId: input.keluargaId,
          nominal: saved.nominal,
        },
      },
    });

    return saved;
  });
}

export async function deleteNilaiIuranObjek(user: AuthUser, nilaiId: string) {
  const existing = await prisma.nilaiIuranObjek.findUnique({
    where: { id: nilaiId },
    select: {
      id: true,
      nominal: true,
      jenisIuran: { select: { orgUnitId: true, nama: true } },
    },
  });

  if (!existing) {
    throw new Error("Nilai khusus tidak ditemukan.");
  }

  await requireOrgAccess(existing.jenisIuran.orgUnitId, IURAN_WRITE_ROLES);

  await prisma.$transaction(async (tx) => {
    await tx.nilaiIuranObjek.delete({ where: { id: existing.id } });
    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.jenisIuran.orgUnitId,
        aksi: "DELETE",
        entitas: "NilaiIuranObjek",
        entitasId: existing.id,
        sebelum: {
          jenisIuranNama: existing.jenisIuran.nama,
          nominal: existing.nominal,
        },
      },
    });
  });
}

export async function createPengecualianIuran(
  user: AuthUser,
  input: CreatePengecualianInput
) {
  const jenis = await prisma.jenisIuran.findUnique({
    where: { id: input.jenisIuranId },
    select: { id: true, orgUnitId: true, nama: true },
  });

  if (!jenis) {
    throw new Error("Jenis iuran tidak ditemukan.");
  }

  await requireOrgAccess(jenis.orgUnitId, IURAN_WRITE_ROLES);
  await assertObjectWithinJenisOrg(
    jenis.orgUnitId,
    input.rumahId,
    input.keluargaId
  );

  const mulai = parseUtcDate(input.mulai);
  const selesai = parseUtcDate(input.selesai);
  if (!mulai) {
    throw new Error("Tanggal mulai pengecualian tidak valid.");
  }
  if (selesai && selesai < mulai) {
    throw new Error(
      "Tanggal selesai pengecualian tidak boleh lebih awal dari tanggal mulai."
    );
  }

  return prisma.$transaction(async (tx) => {
    const created = await tx.pengecualianIuran.create({
      data: {
        jenisIuranId: jenis.id,
        rumahId: input.rumahId,
        keluargaId: input.keluargaId,
        alasan: input.alasan,
        mulai,
        selesai,
        disetujuiOlehId: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: jenis.orgUnitId,
        aksi: "CREATE",
        entitas: "PengecualianIuran",
        entitasId: created.id,
        sesudah: {
          jenisIuranNama: jenis.nama,
          rumahId: created.rumahId,
          keluargaId: created.keluargaId,
          alasan: created.alasan,
          mulai: created.mulai.toISOString(),
          selesai: created.selesai?.toISOString() ?? null,
        },
      },
    });

    return created;
  });
}

export async function revokePengecualianIuran(
  user: AuthUser,
  pengecualianId: string
) {
  const existing = await prisma.pengecualianIuran.findUnique({
    where: { id: pengecualianId },
    select: {
      id: true,
      alasan: true,
      selesai: true,
      jenisIuran: { select: { orgUnitId: true, nama: true } },
    },
  });

  if (!existing) {
    throw new Error("Pengecualian tidak ditemukan.");
  }

  await requireOrgAccess(existing.jenisIuran.orgUnitId, IURAN_WRITE_ROLES);

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.pengecualianIuran.update({
      where: { id: existing.id },
      data: { selesai: now },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.jenisIuran.orgUnitId,
        aksi: "UPDATE",
        entitas: "PengecualianIuran",
        entitasId: existing.id,
        sebelum: { selesai: existing.selesai?.toISOString() ?? null },
        sesudah: {
          jenisIuranNama: existing.jenisIuran.nama,
          dicabutPada: now.toISOString(),
        },
      },
    });
  });
}
