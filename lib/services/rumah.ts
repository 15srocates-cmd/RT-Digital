import {
  Prisma,
  Role,
  StatusHuni,
  StatusHunian,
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
import { sanitizeAuditData } from "@/lib/utils/privacy";
import type { CreateRumahInput, UpdateRumahInput } from "@/lib/validation/rumah";
import { recalculateRumahStatus } from "./hunian";
import {
  buildWilayahSuffix,
  composeRumahAlamat,
  resolveTargetRtOrgUnit,
} from "./org";

export const RUMAH_READ_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN_KOTA,
  Role.OPERATOR_KELURAHAN,
  Role.KETUA_RW,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
  Role.BENDAHARA_RT,
];

export const RUMAH_WRITE_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export function canReadRumah(user: AuthUser): boolean {
  return hasAnyRole(user, RUMAH_READ_ROLES);
}

export function canManageRumah(user: AuthUser): boolean {
  return hasAnyRole(user, RUMAH_WRITE_ROLES);
}

export interface ListRumahFilters {
  q?: string;
  status?: StatusHuni | "SEMUA";
  includeArchived?: boolean;
}

export async function listRumahForUser(
  user: AuthUser,
  filters: ListRumahFilters = {}
) {
  if (!canReadRumah(user)) {
    throw new AuthError("Anda tidak memiliki akses ke daftar rumah.", 403);
  }

  const query = filters.q?.trim();
  const where: Prisma.RumahWhereInput = {
    orgUnit: getAccessibleOrgFilter(user),
    ...(filters.includeArchived ? {} : { aktif: true }),
    ...(filters.status && filters.status !== "SEMUA"
      ? { statusHuni: filters.status }
      : {}),
    ...(query
      ? {
          OR: [
            { kode: { contains: query, mode: "insensitive" } },
            { alamat: { contains: query, mode: "insensitive" } },
            { jalan: { contains: query, mode: "insensitive" } },
            { pemilikNama: { contains: query, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const rows = await prisma.rumah.findMany({
    where,
    select: {
      id: true,
      kode: true,
      alamat: true,
      jalan: true,
      nomor: true,
      statusHuni: true,
      pemilikNama: true,
      aktif: true,
      orgUnit: { select: { id: true, nama: true, alamat: true, path: true } },
      hunian: {
        where: { status: StatusHunian.AKTIF },
        select: {
          id: true,
          jenisDomisili: true,
          keluarga: {
            select: {
              id: true,
              namaKepalaKeluarga: true,
              _count: { select: { anggota: true } },
            },
          },
        },
      },
    },
    orderBy: [{ aktif: "desc" }, { kode: "asc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    kode: row.kode,
    alamat: row.alamat,
    jalan: row.jalan,
    nomor: row.nomor,
    statusHuni: row.statusHuni,
    pemilikNama: row.pemilikNama,
    aktif: row.aktif,
    orgUnit: row.orgUnit,
    jumlahKK: row.hunian.length,
    jumlahJiwa: row.hunian.reduce(
      (sum, item) => sum + item.keluarga._count.anggota,
      0
    ),
    penghuniRingkas: row.hunian
      .map((item) => item.keluarga.namaKepalaKeluarga)
      .filter((name): name is string => Boolean(name)),
  }));
}

export async function listActiveRumahOptionsForUser(user: AuthUser) {
  if (!canReadRumah(user)) {
    throw new AuthError("Anda tidak memiliki akses ke daftar rumah.", 403);
  }

  return prisma.rumah.findMany({
    where: {
      orgUnit: getAccessibleOrgFilter(user),
      aktif: true,
    },
    select: {
      id: true,
      kode: true,
      alamat: true,
      statusHuni: true,
      orgUnitId: true,
      orgUnit: { select: { nama: true } },
    },
    orderBy: { kode: "asc" },
  });
}

export async function getRumahDetailForUser(user: AuthUser, rumahId: string) {
  if (!canReadRumah(user)) {
    throw new AuthError("Anda tidak memiliki akses ke detail rumah.", 403);
  }

  const rumah = await prisma.rumah.findUnique({
    where: { id: rumahId },
    select: {
      id: true,
      orgUnitId: true,
      kode: true,
      alamat: true,
      jalan: true,
      nomor: true,
      statusHuni: true,
      pemilikNama: true,
      pemilikKontak: true,
      catatan: true,
      aktif: true,
      createdAt: true,
      updatedAt: true,
      orgUnit: { select: { id: true, nama: true, alamat: true, path: true } },
      hunian: {
        select: {
          id: true,
          jenisDomisili: true,
          mulai: true,
          selesai: true,
          status: true,
          catatan: true,
          keluarga: {
            select: {
              id: true,
              noKK: true,
              namaKepalaKeluarga: true,
              statusWilayah: true,
              statusData: true,
              _count: { select: { anggota: true } },
            },
          },
        },
        orderBy: [{ status: "asc" }, { mulai: "desc" }],
      },
    },
  });

  if (!rumah) {
    return null;
  }

  await requireOrgAccess(rumah.orgUnitId, RUMAH_READ_ROLES, {
    redirectOnFail: true,
  });

  const hunianAktif = rumah.hunian.filter(
    (item) => item.status === StatusHunian.AKTIF
  );
  const riwayatHunian = rumah.hunian.filter(
    (item) => item.status === StatusHunian.SELESAI
  );

  const wilayahSuffix = buildWilayahSuffix({
    rtAlamat: rumah.orgUnit.alamat,
    rtNama: rumah.orgUnit.nama,
  });

  return {
    ...rumah,
    wilayahSuffix,
    hunianAktif,
    riwayatHunian,
  };
}

async function generateNextRumahKode(
  tx: Prisma.TransactionClient,
  orgUnitId: string
): Promise<string> {
  const existing = await tx.rumah.findMany({
    where: { orgUnitId },
    select: { kode: true },
  });

  const used = new Set(existing.map((item) => item.kode.toUpperCase()));
  let maxNum = 0;
  for (const item of existing) {
    const match = /^R-(\d+)$/i.exec(item.kode.trim());
    if (match) {
      const parsed = Number.parseInt(match[1], 10);
      if (parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  let candidateNum = maxNum + 1;
  let candidate = `R-${String(candidateNum).padStart(3, "0")}`;
  while (used.has(candidate)) {
    candidateNum += 1;
    candidate = `R-${String(candidateNum).padStart(3, "0")}`;
  }
  return candidate;
}

export async function createRumah(user: AuthUser, input: CreateRumahInput) {
  const targetRt = await resolveTargetRtOrgUnit(
    user,
    RUMAH_WRITE_ROLES,
    input.orgUnitId
  );

  if (input.kode) {
    const existingKode = await prisma.rumah.findUnique({
      where: {
        orgUnitId_kode: {
          orgUnitId: targetRt.id,
          kode: input.kode,
        },
      },
      select: { id: true },
    });

    if (existingKode) {
      throw new Error("Kode rumah sudah dipakai di RT ini. Gunakan kode lain.");
    }
  }

  // Deduplikasi KK jika dikirim ganda
  const uniqueHunian = new Map<string, (typeof input.hunianAwal)[number]>();
  for (const item of input.hunianAwal) {
    uniqueHunian.set(item.keluargaId, item);
  }
  const hunianItems = Array.from(uniqueHunian.values());

  const composedAlamat = composeRumahAlamat({
    jalan: input.jalan,
    nomor: input.nomor,
    wilayahSuffix: targetRt.wilayahSuffix,
  });

  return prisma.$transaction(async (tx) => {
    const finalKode =
      input.kode ?? (await generateNextRumahKode(tx, targetRt.id));

    const created = await tx.rumah.create({
      data: {
        orgUnitId: targetRt.id,
        kode: finalKode,
        alamat: composedAlamat,
        jalan: input.jalan,
        nomor: input.nomor,
        pemilikNama: input.pemilikNama,
        pemilikKontak: input.pemilikKontak,
        catatan: input.catatan,
        statusHuni: StatusHuni.KOSONG,
        aktif: true,
      },
    });

    for (const item of hunianItems) {
      const mulaiDate = parseUtcDate(item.mulai);
      if (!mulaiDate) {
        throw new Error("Tanggal mulai tinggal tidak valid.");
      }

      const keluarga = await tx.keluarga.findUnique({
        where: { id: item.keluargaId },
        select: { id: true, orgUnitId: true },
      });

      if (!keluarga) {
        throw new Error("Salah satu KK yang dipilih tidak ditemukan.");
      }

      if (keluarga.orgUnitId && keluarga.orgUnitId !== targetRt.id) {
        await requireOrgAccess(keluarga.orgUnitId, RUMAH_WRITE_ROLES);
      }

      const existingActive = await tx.hunian.findFirst({
        where: {
          keluargaId: keluarga.id,
          status: StatusHunian.AKTIF,
        },
        select: { id: true, rumah: { select: { kode: true } } },
      });

      if (existingActive) {
        throw new Error(
          `KK sudah punya hunian aktif di rumah ${existingActive.rumah.kode}. Pindahkan penghuni lama terlebih dahulu.`
        );
      }

      await tx.hunian.create({
        data: {
          rumahId: created.id,
          keluargaId: keluarga.id,
          jenisDomisili: item.jenisDomisili,
          mulai: mulaiDate,
          status: StatusHunian.AKTIF,
          catatan: item.catatan,
        },
      });

      await tx.keluarga.update({
        where: { id: keluarga.id },
        data: {
          orgUnitId: targetRt.id,
          statusWilayah: StatusWilayah.DALAM_WILAYAH,
        },
      });
    }

    const finalStatus = await recalculateRumahStatus(tx, created.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "CREATE",
        entitas: "Rumah",
        entitasId: created.id,
        sesudah: sanitizeAuditData({
          kode: created.kode,
          alamat: created.alamat,
          statusHuni: finalStatus,
          jumlahKKDitautkan: hunianItems.length,
        }),
      },
    });

    return { ...created, statusHuni: finalStatus };
  });
}

export async function updateRumah(
  user: AuthUser,
  rumahId: string,
  input: UpdateRumahInput
) {
  const existing = await prisma.rumah.findUnique({
    where: { id: rumahId },
    select: {
      id: true,
      orgUnitId: true,
      kode: true,
      alamat: true,
      jalan: true,
      nomor: true,
      pemilikNama: true,
      pemilikKontak: true,
      catatan: true,
    },
  });

  if (!existing) {
    throw new Error("Rumah tidak ditemukan.");
  }

  const targetRt = await resolveTargetRtOrgUnit(
    user,
    RUMAH_WRITE_ROLES,
    existing.orgUnitId
  );

  const nextKode = input.kode ?? existing.kode;
  if (existing.kode !== nextKode) {
    const duplicate = await prisma.rumah.findUnique({
      where: {
        orgUnitId_kode: {
          orgUnitId: existing.orgUnitId,
          kode: nextKode,
        },
      },
      select: { id: true },
    });

    if (duplicate && duplicate.id !== existing.id) {
      throw new Error("Kode rumah sudah dipakai di RT ini. Gunakan kode lain.");
    }
  }

  const composedAlamat = composeRumahAlamat({
    jalan: input.jalan,
    nomor: input.nomor,
    wilayahSuffix: targetRt.wilayahSuffix,
  });

  return prisma.$transaction(async (tx) => {
    const updated = await tx.rumah.update({
      where: { id: existing.id },
      data: {
        kode: nextKode,
        alamat: composedAlamat,
        jalan: input.jalan,
        nomor: input.nomor,
        pemilikNama: input.pemilikNama,
        pemilikKontak: input.pemilikKontak,
        catatan: input.catatan,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "UPDATE",
        entitas: "Rumah",
        entitasId: existing.id,
        sebelum: sanitizeAuditData({
          kode: existing.kode,
          alamat: existing.alamat,
          pemilikNama: existing.pemilikNama,
        }),
        sesudah: sanitizeAuditData({
          kode: updated.kode,
          alamat: updated.alamat,
          pemilikNama: updated.pemilikNama,
        }),
      },
    });

    return updated;
  });
}

export async function setRumahArchiveStatus(
  user: AuthUser,
  rumahId: string,
  aktif: boolean
) {
  const existing = await prisma.rumah.findUnique({
    where: { id: rumahId },
    select: {
      id: true,
      orgUnitId: true,
      kode: true,
      aktif: true,
      _count: {
        select: {
          hunian: { where: { status: StatusHunian.AKTIF } },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("Rumah tidak ditemukan.");
  }

  await requireOrgAccess(existing.orgUnitId, RUMAH_WRITE_ROLES);

  if (!aktif && existing._count.hunian > 0) {
    throw new Error(
      "Rumah tidak dapat diarsipkan karena masih memiliki penghuni aktif. Pindahkan atau tutup hunian terlebih dahulu."
    );
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.rumah.update({
      where: { id: existing.id },
      data: { aktif },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "UPDATE",
        entitas: "Rumah",
        entitasId: existing.id,
        sebelum: { kode: existing.kode, aktif: existing.aktif },
        sesudah: { kode: updated.kode, aktif: updated.aktif },
      },
    });

    return updated;
  });
}
