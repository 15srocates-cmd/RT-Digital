import {
  Prisma,
  Role,
  StatusData,
  StatusHunian,
  StatusWilayah,
} from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireKeluargaAccess,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { parseUtcDate } from "@/lib/utils/format";
import { maskNik, maskNoKK, sanitizeAuditData } from "@/lib/utils/privacy";
import type {
  CreateKeluargaInput,
  UpdateKeluargaInput,
  WargaInput,
} from "@/lib/validation/keluarga";
import { resolveTargetRtOrgUnit } from "./org";

export const KELUARGA_READ_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.ADMIN_KOTA,
  Role.OPERATOR_KELURAHAN,
  Role.KETUA_RW,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
  Role.BENDAHARA_RT,
];

export const KELUARGA_WRITE_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
  Role.SEKRETARIS_RT,
];

export function canReadAllKeluarga(user: AuthUser): boolean {
  return hasAnyRole(user, KELUARGA_READ_ROLES);
}

export function canManageKeluarga(user: AuthUser): boolean {
  return hasAnyRole(user, KELUARGA_WRITE_ROLES);
}

function isKepalaKeluargaLabel(hubungan: string | null | undefined): boolean {
  if (!hubungan) {
    return false;
  }
  const normalized = hubungan.trim().toUpperCase();
  return normalized === "KEPALA KELUARGA" || normalized === "KK";
}

function computeWargaStatusData(input: {
  nik: string | null;
  nama: string;
  jenisKelamin: string | null;
  tanggalLahir: Date | null;
}): StatusData {
  if (
    input.nik &&
    /^\d{16}$/.test(input.nik) &&
    input.nama.trim().length >= 2 &&
    input.jenisKelamin &&
    input.tanggalLahir
  ) {
    return StatusData.LENGKAP;
  }
  return StatusData.SEBAGIAN;
}

export async function refreshKeluargaCache(
  tx: Prisma.TransactionClient,
  keluargaId: string
) {
  const keluarga = await tx.keluarga.findUnique({
    where: { id: keluargaId },
    select: {
      id: true,
      noKK: true,
      anggota: {
        select: {
          id: true,
          nama: true,
          nik: true,
          hubunganKeluarga: true,
          statusData: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!keluarga) {
    return;
  }

  const kepala =
    keluarga.anggota.find((item) =>
      isKepalaKeluargaLabel(item.hubunganKeluarga)
    ) ?? keluarga.anggota[0];

  const isLengkap = Boolean(
    keluarga.noKK &&
      /^\d{16}$/.test(keluarga.noKK) &&
      kepala &&
      kepala.nik &&
      /^\d{16}$/.test(kepala.nik) &&
      keluarga.anggota.every((item) => item.statusData === StatusData.LENGKAP)
  );

  await tx.keluarga.update({
    where: { id: keluarga.id },
    data: {
      namaKepalaKeluarga: kepala?.nama ?? null,
      statusData: isLengkap ? StatusData.LENGKAP : StatusData.SEBAGIAN,
    },
  });
}

export type KeluargaListFilter =
  | "SEMUA"
  | "TERTAUT"
  | "BELUM_TERTAUT"
  | "LUAR_WILAYAH"
  | "DATA_SEBAGIAN";

export async function listKeluargaForUser(
  user: AuthUser,
  options: { q?: string; filter?: KeluargaListFilter } = {}
) {
  if (!canReadAllKeluarga(user)) {
    throw new AuthError("Anda tidak memiliki akses ke daftar KK.", 403);
  }

  const query = options.q?.trim();
  const filter = options.filter ?? "SEMUA";

  const where: Prisma.KeluargaWhereInput = {
    orgUnit: getAccessibleOrgFilter(user),
    ...(filter === "TERTAUT"
      ? { hunian: { some: { status: StatusHunian.AKTIF } } }
      : {}),
    ...(filter === "BELUM_TERTAUT"
      ? { hunian: { none: { status: StatusHunian.AKTIF } } }
      : {}),
    ...(filter === "LUAR_WILAYAH"
      ? { statusWilayah: StatusWilayah.LUAR_WILAYAH }
      : {}),
    ...(filter === "DATA_SEBAGIAN"
      ? { statusData: StatusData.SEBAGIAN }
      : {}),
    ...(query
      ? {
          OR: [
            { namaKepalaKeluarga: { contains: query, mode: "insensitive" } },
            { noKK: { contains: query.replace(/\D/g, "") || query } },
            {
              anggota: {
                some: { nama: { contains: query, mode: "insensitive" } },
              },
            },
          ],
        }
      : {}),
  };

  const rows = await prisma.keluarga.findMany({
    where,
    select: {
      id: true,
      noKK: true,
      namaKepalaKeluarga: true,
      rtAsal: true,
      rwAsal: true,
      statusWilayah: true,
      statusData: true,
      orgUnit: { select: { id: true, nama: true } },
      _count: { select: { anggota: true } },
      hunian: {
        where: { status: StatusHunian.AKTIF },
        select: {
          id: true,
          jenisDomisili: true,
          mulai: true,
          rumah: { select: { id: true, kode: true, alamat: true } },
        },
        take: 1,
      },
    },
    orderBy: [{ namaKepalaKeluarga: "asc" }, { createdAt: "desc" }],
  });

  return rows.map((row) => ({
    id: row.id,
    noKKMasked: maskNoKK(row.noKK),
    hasNoKK: Boolean(row.noKK),
    namaKepalaKeluarga: row.namaKepalaKeluarga ?? "(Belum ada kepala keluarga)",
    rtAsal: row.rtAsal,
    rwAsal: row.rwAsal,
    statusWilayah: row.statusWilayah,
    statusData: row.statusData,
    orgUnit: row.orgUnit,
    jumlahAnggota: row._count.anggota,
    hunianAktif: row.hunian[0] ?? null,
  }));
}

export async function listUnlinkedKeluargaForUser(user: AuthUser) {
  return listKeluargaForUser(user, { filter: "BELUM_TERTAUT" });
}

export async function getKeluargaDetailForUser(
  user: AuthUser,
  keluargaId: string
) {
  await requireKeluargaAccess(keluargaId, { redirectOnFail: true });

  const keluarga = await prisma.keluarga.findUnique({
    where: { id: keluargaId },
    select: {
      id: true,
      orgUnitId: true,
      noKK: true,
      namaKepalaKeluarga: true,
      alamatKK: true,
      rtAsal: true,
      rwAsal: true,
      kelurahanAsal: true,
      statusWilayah: true,
      statusData: true,
      catatan: true,
      createdAt: true,
      updatedAt: true,
      orgUnit: { select: { id: true, nama: true } },
      anggota: {
        select: {
          id: true,
          nik: true,
          nama: true,
          jenisKelamin: true,
          tempatLahir: true,
          tanggalLahir: true,
          agama: true,
          pendidikan: true,
          pekerjaan: true,
          kewarganegaraan: true,
          hubunganKeluarga: true,
          tempatAsal: true,
          noHp: true,
          statusData: true,
        },
        orderBy: { createdAt: "asc" },
      },
      hunian: {
        select: {
          id: true,
          jenisDomisili: true,
          mulai: true,
          selesai: true,
          status: true,
          catatan: true,
          rumah: {
            select: {
              id: true,
              kode: true,
              alamat: true,
              statusHuni: true,
            },
          },
        },
        orderBy: [{ status: "asc" }, { mulai: "desc" }],
      },
      users: {
        select: {
          id: true,
          nama: true,
          email: true,
          noHp: true,
        },
      },
    },
  });

  if (!keluarga) {
    return null;
  }

  const hunianAktif =
    keluarga.hunian.find((item) => item.status === StatusHunian.AKTIF) ?? null;
  const riwayatHunian = keluarga.hunian.filter(
    (item) => item.status === StatusHunian.SELESAI
  );

  return {
    id: keluarga.id,
    orgUnitId: keluarga.orgUnitId,
    orgUnit: keluarga.orgUnit,
    noKKMasked: maskNoKK(keluarga.noKK),
    noKK: canManageKeluarga(user) ? keluarga.noKK : null,
    namaKepalaKeluarga:
      keluarga.namaKepalaKeluarga ?? "(Belum ada kepala keluarga)",
    alamatKK: keluarga.alamatKK,
    rtAsal: keluarga.rtAsal,
    rwAsal: keluarga.rwAsal,
    kelurahanAsal: keluarga.kelurahanAsal,
    statusWilayah: keluarga.statusWilayah,
    statusData: keluarga.statusData,
    catatan: keluarga.catatan,
    anggota: keluarga.anggota.map((member) => ({
      id: member.id,
      nikMasked: maskNik(member.nik),
      hasNik: Boolean(member.nik),
      nama: member.nama,
      jenisKelamin: member.jenisKelamin,
      tempatLahir: member.tempatLahir,
      tanggalLahir: member.tanggalLahir,
      agama: member.agama,
      pendidikan: member.pendidikan,
      pekerjaan: member.pekerjaan,
      kewarganegaraan: member.kewarganegaraan,
      hubunganKeluarga: member.hubunganKeluarga,
      tempatAsal: member.tempatAsal,
      noHp: member.noHp,
      statusData: member.statusData,
    })),
    hunianAktif,
    riwayatHunian,
    linkedUsers: keluarga.users,
  };
}

export async function createKeluarga(
  user: AuthUser,
  input: CreateKeluargaInput
) {
  const targetRt = await resolveTargetRtOrgUnit(
    user,
    KELUARGA_WRITE_ROLES,
    input.orgUnitId
  );

  if (input.noKK) {
    const duplicateKK = await prisma.keluarga.findUnique({
      where: { noKK: input.noKK },
      select: { id: true },
    });
    if (duplicateKK) {
      throw new Error("Nomor KK sudah terdaftar di sistem.");
    }
  }

  if (input.kepalaKeluarga.nik) {
    const duplicateNik = await prisma.warga.findUnique({
      where: { nik: input.kepalaKeluarga.nik },
      select: { id: true },
    });
    if (duplicateNik) {
      throw new Error("NIK kepala keluarga sudah terdaftar pada warga lain.");
    }
  }

  const tanggalLahir = parseUtcDate(input.kepalaKeluarga.tanggalLahir);
  const wargaStatus = computeWargaStatusData({
    nik: input.kepalaKeluarga.nik,
    nama: input.kepalaKeluarga.nama,
    jenisKelamin: input.kepalaKeluarga.jenisKelamin,
    tanggalLahir,
  });

  return prisma.$transaction(async (tx) => {
    const createdKK = await tx.keluarga.create({
      data: {
        orgUnitId: targetRt.id,
        noKK: input.noKK,
        namaKepalaKeluarga: input.kepalaKeluarga.nama,
        alamatKK: input.alamatKK,
        rtAsal: input.rtAsal,
        rwAsal: input.rwAsal,
        kelurahanAsal: input.kelurahanAsal,
        statusWilayah: input.statusWilayah,
        statusData: StatusData.SEBAGIAN,
        catatan: input.catatan,
      },
    });

    const createdWarga = await tx.warga.create({
      data: {
        keluargaId: createdKK.id,
        nik: input.kepalaKeluarga.nik,
        nama: input.kepalaKeluarga.nama,
        jenisKelamin: input.kepalaKeluarga.jenisKelamin,
        tempatLahir: input.kepalaKeluarga.tempatLahir,
        tanggalLahir,
        agama: input.kepalaKeluarga.agama,
        pendidikan: input.kepalaKeluarga.pendidikan,
        pekerjaan: input.kepalaKeluarga.pekerjaan,
        kewarganegaraan: input.kepalaKeluarga.kewarganegaraan,
        hubunganKeluarga:
          input.kepalaKeluarga.hubunganKeluarga ?? "Kepala Keluarga",
        tempatAsal: input.kepalaKeluarga.tempatAsal,
        noHp: input.kepalaKeluarga.noHp,
        statusData: wargaStatus,
      },
    });

    await refreshKeluargaCache(tx, createdKK.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: targetRt.id,
        aksi: "CREATE",
        entitas: "Keluarga",
        entitasId: createdKK.id,
        sesudah: sanitizeAuditData({
          noKK: createdKK.noKK,
          namaKepalaKeluarga: createdWarga.nama,
          nik: createdWarga.nik,
          statusWilayah: createdKK.statusWilayah,
        }),
      },
    });

    return createdKK;
  });
}

export async function updateKeluarga(
  user: AuthUser,
  keluargaId: string,
  input: UpdateKeluargaInput
) {
  const existing = await prisma.keluarga.findUnique({
    where: { id: keluargaId },
    select: {
      id: true,
      orgUnitId: true,
      noKK: true,
      statusWilayah: true,
      alamatKK: true,
    },
  });

  if (!existing) {
    throw new Error("Data KK tidak ditemukan.");
  }

  if (existing.orgUnitId) {
    await requireOrgAccess(existing.orgUnitId, KELUARGA_WRITE_ROLES);
  } else {
    await resolveTargetRtOrgUnit(user, KELUARGA_WRITE_ROLES);
  }

  if (input.noKK && input.noKK !== existing.noKK) {
    const duplicate = await prisma.keluarga.findUnique({
      where: { noKK: input.noKK },
      select: { id: true },
    });
    if (duplicate && duplicate.id !== existing.id) {
      throw new Error("Nomor KK sudah terdaftar pada keluarga lain.");
    }
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.keluarga.update({
      where: { id: existing.id },
      data: {
        noKK: input.noKK,
        alamatKK: input.alamatKK,
        rtAsal: input.rtAsal,
        rwAsal: input.rwAsal,
        kelurahanAsal: input.kelurahanAsal,
        statusWilayah: input.statusWilayah,
        catatan: input.catatan,
      },
    });

    await refreshKeluargaCache(tx, existing.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.orgUnitId,
        aksi: "UPDATE",
        entitas: "Keluarga",
        entitasId: existing.id,
        sebelum: sanitizeAuditData({
          noKK: existing.noKK,
          statusWilayah: existing.statusWilayah,
        }),
        sesudah: sanitizeAuditData({
          noKK: updated.noKK,
          statusWilayah: updated.statusWilayah,
        }),
      },
    });

    return updated;
  });
}

export async function addWargaToKeluarga(
  user: AuthUser,
  keluargaId: string,
  input: WargaInput
) {
  const keluarga = await prisma.keluarga.findUnique({
    where: { id: keluargaId },
    select: { id: true, orgUnitId: true },
  });

  if (!keluarga) {
    throw new Error("Data KK tidak ditemukan.");
  }

  if (keluarga.orgUnitId) {
    await requireOrgAccess(keluarga.orgUnitId, KELUARGA_WRITE_ROLES);
  } else {
    await resolveTargetRtOrgUnit(user, KELUARGA_WRITE_ROLES);
  }

  if (input.nik) {
    const duplicateNik = await prisma.warga.findUnique({
      where: { nik: input.nik },
      select: { id: true },
    });
    if (duplicateNik) {
      throw new Error("NIK sudah terdaftar pada warga lain.");
    }
  }

  const tanggalLahir = parseUtcDate(input.tanggalLahir);
  const statusData = computeWargaStatusData({
    nik: input.nik,
    nama: input.nama,
    jenisKelamin: input.jenisKelamin,
    tanggalLahir,
  });

  return prisma.$transaction(async (tx) => {
    const created = await tx.warga.create({
      data: {
        keluargaId: keluarga.id,
        nik: input.nik,
        nama: input.nama,
        jenisKelamin: input.jenisKelamin,
        tempatLahir: input.tempatLahir,
        tanggalLahir,
        agama: input.agama,
        pendidikan: input.pendidikan,
        pekerjaan: input.pekerjaan,
        kewarganegaraan: input.kewarganegaraan,
        hubunganKeluarga: input.hubunganKeluarga,
        tempatAsal: input.tempatAsal,
        noHp: input.noHp,
        statusData,
      },
    });

    await refreshKeluargaCache(tx, keluarga.id);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: keluarga.orgUnitId,
        aksi: "CREATE",
        entitas: "Warga",
        entitasId: created.id,
        sesudah: sanitizeAuditData({
          keluargaId: keluarga.id,
          nama: created.nama,
          nik: created.nik,
          hubunganKeluarga: created.hubunganKeluarga,
        }),
      },
    });

    return created;
  });
}

export async function deleteWargaFromKeluarga(user: AuthUser, wargaId: string) {
  const existing = await prisma.warga.findUnique({
    where: { id: wargaId },
    select: {
      id: true,
      keluargaId: true,
      nama: true,
      nik: true,
      hubunganKeluarga: true,
      keluarga: {
        select: {
          orgUnitId: true,
          _count: { select: { anggota: true } },
        },
      },
    },
  });

  if (!existing) {
    throw new Error("Data warga tidak ditemukan.");
  }

  if (existing.keluarga.orgUnitId) {
    await requireOrgAccess(existing.keluarga.orgUnitId, KELUARGA_WRITE_ROLES);
  } else {
    await resolveTargetRtOrgUnit(user, KELUARGA_WRITE_ROLES);
  }

  if (existing.keluarga._count.anggota <= 1) {
    throw new Error(
      "Tidak dapat menghapus satu-satunya anggota dalam KK. Tambahkan anggota lain terlebih dahulu."
    );
  }

  return prisma.$transaction(async (tx) => {
    await tx.warga.delete({ where: { id: existing.id } });
    await refreshKeluargaCache(tx, existing.keluargaId);

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.keluarga.orgUnitId,
        aksi: "DELETE",
        entitas: "Warga",
        entitasId: existing.id,
        sebelum: sanitizeAuditData({
          keluargaId: existing.keluargaId,
          nama: existing.nama,
          nik: existing.nik,
          hubunganKeluarga: existing.hubunganKeluarga,
        }),
      },
    });
  });
}

export async function listLinkableWargaUsers(
  user: AuthUser,
  orgUnitId: string | null
) {
  if (!canManageKeluarga(user) || !orgUnitId) {
    return [];
  }

  await requireOrgAccess(orgUnitId, KELUARGA_WRITE_ROLES);

  return prisma.user.findMany({
    where: {
      aktif: true,
      roles: {
        some: {
          orgUnitId,
          role: Role.WARGA,
          aktif: true,
        },
      },
    },
    select: {
      id: true,
      nama: true,
      email: true,
      noHp: true,
      keluargaId: true,
    },
    orderBy: { nama: "asc" },
  });
}

export async function linkWargaUserToKeluarga(
  user: AuthUser,
  keluargaId: string,
  targetUserId: string
) {
  const keluarga = await prisma.keluarga.findUnique({
    where: { id: keluargaId },
    select: { id: true, orgUnitId: true, namaKepalaKeluarga: true },
  });

  if (!keluarga || !keluarga.orgUnitId) {
    throw new Error("Data KK tidak ditemukan.");
  }

  await requireOrgAccess(keluarga.orgUnitId, KELUARGA_WRITE_ROLES);

  const targetUser = await prisma.user.findFirst({
    where: {
      id: targetUserId,
      aktif: true,
      roles: {
        some: {
          orgUnitId: keluarga.orgUnitId,
          role: Role.WARGA,
          aktif: true,
        },
      },
    },
    select: { id: true, nama: true, keluargaId: true },
  });

  if (!targetUser) {
    throw new Error("Akun warga tidak ditemukan di RT ini.");
  }

  return prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: targetUser.id },
      data: { keluargaId: keluarga.id },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: keluarga.orgUnitId,
        aksi: "UPDATE",
        entitas: "User",
        entitasId: targetUser.id,
        sebelum: { keluargaId: targetUser.keluargaId },
        sesudah: {
          keluargaId: keluarga.id,
          namaKepalaKeluarga: keluarga.namaKepalaKeluarga,
        },
      },
    });
  });
}
