import { Role, StatusLayanan } from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import type {
  CreateLayananInput,
  UpdateLayananStatusInput,
} from "@/lib/validation/warga-portal";

export const LAYANAN_MANAGER_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export const LAYANAN_ACCESS_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
  Role.WARGA,
];

export function canManageLayanan(user: AuthUser): boolean {
  return hasAnyRole(user, LAYANAN_MANAGER_ROLES);
}

export function canAccessLayanan(user: AuthUser): boolean {
  return hasAnyRole(user, LAYANAN_ACCESS_ROLES);
}

export async function listLayananForUser(
  user: AuthUser,
  options: { limit?: number } = {}
) {
  if (!canAccessLayanan(user)) {
    throw new AuthError("Anda tidak memiliki akses ke halaman layanan.", 403);
  }

  const manager = canManageLayanan(user);

  return prisma.permohonanLayanan.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
      ...(manager ? {} : { pemohonId: user.id }),
    },
    select: {
      id: true,
      jenis: true,
      judul: true,
      keterangan: true,
      status: true,
      catatanPengurus: true,
      diprosesPada: true,
      createdAt: true,
      orgUnit: {
        select: {
          id: true,
          nama: true,
        },
      },
      pemohon: {
        select: {
          id: true,
          nama: true,
        },
      },
      diprosesOleh: {
        select: {
          nama: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
    ...(options.limit ? { take: options.limit } : {}),
  });
}

export async function createPermohonanLayanan(
  user: AuthUser,
  input: CreateLayananInput
) {
  if (!canAccessLayanan(user)) {
    throw new AuthError("Anda tidak memiliki izin mengajukan layanan.", 403);
  }

  const targetOrgUnitId = user.primaryOrgUnit?.id;
  if (!targetOrgUnitId) {
    throw new AuthError("Unit organisasi aktif tidak ditemukan.", 403);
  }

  await requireOrgAccess(targetOrgUnitId, LAYANAN_ACCESS_ROLES);

  return prisma.$transaction(async (tx) => {
    const created = await tx.permohonanLayanan.create({
      data: {
        orgUnitId: targetOrgUnitId,
        pemohonId: user.id,
        jenis: input.jenis,
        judul: input.judul,
        keterangan: input.keterangan,
        status: StatusLayanan.MENUNGGU,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetOrgUnitId,
        aksi: "CREATE",
        entitas: "PermohonanLayanan",
        entitasId: created.id,
        sesudah: {
          jenis: created.jenis,
          judul: created.judul,
          status: created.status,
        },
      },
    });

    return created;
  });
}

export async function updatePermohonanLayananStatus(
  user: AuthUser,
  input: UpdateLayananStatusInput
) {
  const existing = await prisma.permohonanLayanan.findUnique({
    where: { id: input.layananId },
    select: {
      id: true,
      orgUnitId: true,
      status: true,
      catatanPengurus: true,
    },
  });

  if (!existing) {
    throw new AuthError("Permohonan layanan tidak ditemukan.", 404);
  }

  await requireOrgAccess(existing.orgUnitId, LAYANAN_MANAGER_ROLES);

  return prisma.$transaction(async (tx) => {
    const updated = await tx.permohonanLayanan.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        catatanPengurus: input.catatanPengurus,
        diprosesOlehId: user.id,
        diprosesPada: new Date(),
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "UPDATE",
        entitas: "PermohonanLayanan",
        entitasId: existing.id,
        sebelum: {
          status: existing.status,
          catatanPengurus: existing.catatanPengurus,
        },
        sesudah: {
          status: updated.status,
          catatanPengurus: updated.catatanPengurus,
        },
      },
    });

    return updated;
  });
}
