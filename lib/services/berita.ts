import { Role, StatusBerita } from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import type {
  CreateBeritaInput,
  UpdateBeritaStatusInput,
} from "@/lib/validation/warga-portal";

export const BERITA_MANAGER_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export function canManageBerita(user: AuthUser): boolean {
  return hasAnyRole(user, BERITA_MANAGER_ROLES);
}

export async function listBeritaForUser(
  user: AuthUser,
  options: { limit?: number } = {}
) {
  const manager = canManageBerita(user);

  return prisma.berita.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
      ...(manager ? {} : { status: StatusBerita.TERBIT }),
    },
    select: {
      id: true,
      judul: true,
      ringkasan: true,
      isi: true,
      kategori: true,
      status: true,
      dipublikasiPada: true,
      createdAt: true,
      orgUnit: {
        select: {
          id: true,
          nama: true,
        },
      },
      penulis: {
        select: {
          nama: true,
        },
      },
    },
    orderBy: [{ dipublikasiPada: "desc" }, { createdAt: "desc" }],
    ...(options.limit ? { take: options.limit } : {}),
  });
}

export async function createBerita(user: AuthUser, input: CreateBeritaInput) {
  const targetOrgUnitId = user.primaryOrgUnit?.id;
  if (!targetOrgUnitId) {
    throw new AuthError("Unit organisasi aktif tidak ditemukan.", 403);
  }

  await requireOrgAccess(targetOrgUnitId, BERITA_MANAGER_ROLES);

  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const created = await tx.berita.create({
      data: {
        orgUnitId: targetOrgUnitId,
        judul: input.judul,
        ringkasan: input.ringkasan,
        isi: input.isi,
        kategori: input.kategori,
        status: input.status,
        dipublikasiPada: input.status === StatusBerita.TERBIT ? now : null,
        penulisId: user.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetOrgUnitId,
        aksi: "CREATE",
        entitas: "Berita",
        entitasId: created.id,
        sesudah: {
          judul: created.judul,
          kategori: created.kategori,
          status: created.status,
        },
      },
    });

    return created;
  });
}

export async function updateBeritaStatus(
  user: AuthUser,
  input: UpdateBeritaStatusInput
) {
  const existing = await prisma.berita.findUnique({
    where: { id: input.beritaId },
    select: {
      id: true,
      orgUnitId: true,
      judul: true,
      status: true,
      dipublikasiPada: true,
    },
  });

  if (!existing) {
    throw new AuthError("Berita tidak ditemukan.", 404);
  }

  await requireOrgAccess(existing.orgUnitId, BERITA_MANAGER_ROLES);

  const now = new Date();
  return prisma.$transaction(async (tx) => {
    const updated = await tx.berita.update({
      where: { id: existing.id },
      data: {
        status: input.status,
        dipublikasiPada:
          input.status === StatusBerita.TERBIT
            ? existing.dipublikasiPada ?? now
            : existing.dipublikasiPada,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "UPDATE",
        entitas: "Berita",
        entitasId: existing.id,
        sebelum: { status: existing.status },
        sesudah: { status: updated.status },
      },
    });

    return updated;
  });
}
