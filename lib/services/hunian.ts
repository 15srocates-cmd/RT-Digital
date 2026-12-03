import {
  JenisDomisili,
  Prisma,
  Role,
  StatusHuni,
  StatusHunian,
  StatusWilayah,
} from "@prisma/client";
import {
  AuthError,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { parseUtcDate } from "@/lib/utils/format";
import { sanitizeAuditData } from "@/lib/utils/privacy";
import type {
  CloseHunianInput,
  LinkHunianInput,
  TransferHunianInput,
} from "@/lib/validation/keluarga";

export const HUNIAN_MANAGER_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export function canManageHunian(user: AuthUser): boolean {
  return hasAnyRole(user, HUNIAN_MANAGER_ROLES);
}

/**
 * Menghitung ulang statusHuni rumah berdasarkan seluruh hunian AKTIF.
 * Tidak ada aktif -> KOSONG
 * Hanya TETAP -> TETAP
 * Hanya SEMENTARA -> SEMENTARA
 * Ada keduanya -> CAMPURAN
 */
export async function recalculateRumahStatus(
  tx: Prisma.TransactionClient,
  rumahId: string
): Promise<StatusHuni> {
  const activeHunian = await tx.hunian.findMany({
    where: {
      rumahId,
      status: StatusHunian.AKTIF,
    },
    select: { jenisDomisili: true },
  });

  let nextStatus: StatusHuni = StatusHuni.KOSONG;
  if (activeHunian.length > 0) {
    const hasTetap = activeHunian.some(
      (item) => item.jenisDomisili === JenisDomisili.TETAP
    );
    const hasSementara = activeHunian.some(
      (item) => item.jenisDomisili === JenisDomisili.SEMENTARA
    );

    if (hasTetap && hasSementara) {
      nextStatus = StatusHuni.CAMPURAN;
    } else if (hasTetap) {
      nextStatus = StatusHuni.TETAP;
    } else {
      nextStatus = StatusHuni.SEMENTARA;
    }
  }

  await tx.rumah.update({
    where: { id: rumahId },
    data: { statusHuni: nextStatus },
  });

  return nextStatus;
}

export async function linkKeluargaToRumah(
  user: AuthUser,
  input: LinkHunianInput
) {
  const mulaiDate = parseUtcDate(input.mulai);
  if (!mulaiDate) {
    throw new Error("Tanggal mulai tinggal tidak valid.");
  }

  const rumah = await prisma.rumah.findUnique({
    where: { id: input.rumahId },
    select: { id: true, orgUnitId: true, kode: true, aktif: true },
  });

  if (!rumah || !rumah.aktif) {
    throw new Error("Rumah tidak ditemukan atau sudah diarsipkan.");
  }

  await requireOrgAccess(rumah.orgUnitId, HUNIAN_MANAGER_ROLES);

  const keluarga = await prisma.keluarga.findUnique({
    where: { id: input.keluargaId },
    select: {
      id: true,
      orgUnitId: true,
      namaKepalaKeluarga: true,
      statusWilayah: true,
    },
  });

  if (!keluarga) {
    throw new Error("Data KK tidak ditemukan.");
  }

  if (keluarga.orgUnitId && keluarga.orgUnitId !== rumah.orgUnitId) {
    await requireOrgAccess(keluarga.orgUnitId, HUNIAN_MANAGER_ROLES);
  }

  return prisma.$transaction(async (tx) => {
    const existingActive = await tx.hunian.findFirst({
      where: {
        keluargaId: keluarga.id,
        status: StatusHunian.AKTIF,
      },
      select: { id: true, rumah: { select: { kode: true } } },
    });

    if (existingActive) {
      throw new Error(
        `KK ini sudah punya hunian aktif di rumah ${existingActive.rumah.kode}. Pindahkan penghuni lama terlebih dahulu.`
      );
    }

    const created = await tx.hunian.create({
      data: {
        rumahId: rumah.id,
        keluargaId: keluarga.id,
        jenisDomisili: input.jenisDomisili,
        mulai: mulaiDate,
        status: StatusHunian.AKTIF,
        catatan: input.catatan,
      },
    });

    await tx.keluarga.update({
      where: { id: keluarga.id },
      data: {
        orgUnitId: rumah.orgUnitId,
        statusWilayah: StatusWilayah.DALAM_WILAYAH,
      },
    });

    const nextStatus = await recalculateRumahStatus(tx, rumah.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: rumah.orgUnitId,
        aksi: "CREATE",
        entitas: "Hunian",
        entitasId: created.id,
        sesudah: sanitizeAuditData({
          rumahId: rumah.id,
          rumahKode: rumah.kode,
          keluargaId: keluarga.id,
          namaKepalaKeluarga: keluarga.namaKepalaKeluarga,
          jenisDomisili: created.jenisDomisili,
          mulai: created.mulai,
          statusRumahBaru: nextStatus,
        }),
      },
    });

    return { hunian: created, statusRumah: nextStatus };
  });
}

export async function closeHunian(user: AuthUser, input: CloseHunianInput) {
  const selesaiDate = parseUtcDate(input.selesai);
  if (!selesaiDate) {
    throw new Error("Tanggal pindah keluar tidak valid.");
  }

  const existing = await prisma.hunian.findUnique({
    where: { id: input.hunianId },
    select: {
      id: true,
      rumahId: true,
      keluargaId: true,
      jenisDomisili: true,
      mulai: true,
      status: true,
      catatan: true,
      rumah: { select: { id: true, orgUnitId: true, kode: true } },
    },
  });

  if (!existing) {
    throw new Error("Data hunian tidak ditemukan.");
  }

  await requireOrgAccess(existing.rumah.orgUnitId, HUNIAN_MANAGER_ROLES);

  if (existing.status !== StatusHunian.AKTIF) {
    throw new Error("Hunian ini sudah ditutup sebelumnya.");
  }

  if (selesaiDate < existing.mulai) {
    throw new Error(
      "Tanggal pindah keluar tidak boleh lebih awal dari tanggal mulai tinggal."
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.hunian.update({
      where: { id: existing.id },
      data: {
        status: StatusHunian.SELESAI,
        selesai: selesaiDate,
        catatan: input.catatan ?? existing.catatan,
      },
    });

    const nextStatus = await recalculateRumahStatus(tx, existing.rumahId);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.rumah.orgUnitId,
        aksi: "UPDATE",
        entitas: "Hunian",
        entitasId: existing.id,
        sebelum: sanitizeAuditData({
          status: existing.status,
          rumahKode: existing.rumah.kode,
        }),
        sesudah: sanitizeAuditData({
          status: updated.status,
          selesai: updated.selesai,
          statusRumahBaru: nextStatus,
        }),
      },
    });

    return { hunian: updated, statusRumah: nextStatus };
  });
}

export async function transferKeluargaHunian(
  user: AuthUser,
  input: TransferHunianInput
) {
  const tanggalPindah = parseUtcDate(input.tanggalPindah);
  if (!tanggalPindah) {
    throw new Error("Tanggal pindah tidak valid.");
  }

  const existing = await prisma.hunian.findUnique({
    where: { id: input.hunianId },
    select: {
      id: true,
      rumahId: true,
      keluargaId: true,
      mulai: true,
      status: true,
      catatan: true,
      rumah: { select: { id: true, orgUnitId: true, kode: true } },
    },
  });

  if (!existing) {
    throw new Error("Hunian aktif tidak ditemukan.");
  }

  if (existing.status !== StatusHunian.AKTIF) {
    throw new Error("Hanya hunian aktif yang dapat dipindahkan.");
  }

  if (existing.rumahId === input.rumahTujuanId) {
    throw new Error("Rumah tujuan sama dengan rumah saat ini.");
  }

  if (tanggalPindah < existing.mulai) {
    throw new Error(
      "Tanggal pindah tidak boleh lebih awal dari tanggal mulai tinggal sebelumnya."
    );
  }

  const targetRumah = await prisma.rumah.findUnique({
    where: { id: input.rumahTujuanId },
    select: { id: true, orgUnitId: true, kode: true, aktif: true },
  });

  if (!targetRumah || !targetRumah.aktif) {
    throw new Error("Rumah tujuan tidak ditemukan atau sudah diarsipkan.");
  }

  await requireOrgAccess(existing.rumah.orgUnitId, HUNIAN_MANAGER_ROLES);
  await requireOrgAccess(targetRumah.orgUnitId, HUNIAN_MANAGER_ROLES);

  return prisma.$transaction(async (tx) => {
    await tx.hunian.update({
      where: { id: existing.id },
      data: {
        status: StatusHunian.SELESAI,
        selesai: tanggalPindah,
      },
    });

    const created = await tx.hunian.create({
      data: {
        rumahId: targetRumah.id,
        keluargaId: existing.keluargaId,
        jenisDomisili: input.jenisDomisili,
        mulai: tanggalPindah,
        status: StatusHunian.AKTIF,
        catatan: input.catatan,
      },
    });

    await tx.keluarga.update({
      where: { id: existing.keluargaId },
      data: {
        orgUnitId: targetRumah.orgUnitId,
        statusWilayah: StatusWilayah.DALAM_WILAYAH,
      },
    });

    const statusRumahLama = await recalculateRumahStatus(tx, existing.rumahId);
    const statusRumahBaru = await recalculateRumahStatus(tx, targetRumah.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRumah.orgUnitId,
        aksi: "UPDATE",
        entitas: "Hunian",
        entitasId: created.id,
        sebelum: sanitizeAuditData({
          hunianLamaId: existing.id,
          rumahAsalKode: existing.rumah.kode,
          statusRumahAsalBaru: statusRumahLama,
        }),
        sesudah: sanitizeAuditData({
          hunianBaruId: created.id,
          rumahTujuanKode: targetRumah.kode,
          jenisDomisili: created.jenisDomisili,
          mulai: created.mulai,
          statusRumahTujuanBaru: statusRumahBaru,
        }),
      },
    });

    return {
      hunianBaru: created,
      statusRumahLama,
      statusRumahBaru,
    };
  });
}

export function isAuthError(error: unknown): error is AuthError {
  return error instanceof AuthError;
}
