import { OrgType, Role } from "@prisma/client";
import {
  AuthError,
  getAccessibleOrgFilter,
  hasAnyRole,
  requireOrgAccess,
  type AuthUser,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";

export const PENGATURAN_ROLES: readonly Role[] = [
  Role.SUPER_ADMIN,
  Role.KETUA_RT,
];

export function canManagePengaturan(user: AuthUser): boolean {
  return hasAnyRole(user, PENGATURAN_ROLES);
}

export interface RtUnitWithWilayah {
  id: string;
  kode: string;
  nama: string;
  path: string;
  alamat: string | null;
  rwNama: string | null;
  kelurahanNama: string | null;
  kecamatanNama: string | null;
  kotaNama: string | null;
  wilayahSuffix: string;
}

function getAncestorPaths(orgPath: string): string[] {
  const segments = orgPath.split("/").filter(Boolean);
  const paths: string[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    paths.push(`/${segments.slice(0, i + 1).join("/")}`);
  }
  return paths;
}

export function buildWilayahSuffix(parts: {
  rtAlamat?: string | null;
  rtNama: string;
  rwNama?: string | null;
  kelurahanNama?: string | null;
  kecamatanNama?: string | null;
  kotaNama?: string | null;
}): string {
  const customAlamat = parts.rtAlamat?.trim();
  if (customAlamat) {
    return customAlamat;
  }

  const rtRw = parts.rwNama
    ? `${parts.rtNama}/${parts.rwNama}`
    : parts.rtNama;

  return [
    rtRw,
    parts.kelurahanNama,
    parts.kecamatanNama,
    parts.kotaNama,
  ]
    .filter((item): item is string => Boolean(item && item.trim()))
    .join(", ");
}

export function composeRumahAlamat(input: {
  jalan: string;
  nomor?: string | null;
  wilayahSuffix: string;
}): string {
  const jalanClean = input.jalan.trim();
  const nomorClean = input.nomor?.trim() ?? "";
  const streetPart = nomorClean ? `${jalanClean} No. ${nomorClean}` : jalanClean;
  const suffixClean = input.wilayahSuffix.trim();
  return suffixClean ? `${streetPart}, ${suffixClean}` : streetPart;
}

export async function listAccessibleRtUnits(
  user: AuthUser
): Promise<RtUnitWithWilayah[]> {
  const rts = await prisma.orgUnit.findMany({
    where: {
      AND: [getAccessibleOrgFilter(user), { type: OrgType.RT, aktif: true }],
    },
    select: {
      id: true,
      kode: true,
      nama: true,
      path: true,
      alamat: true,
    },
    orderBy: [{ path: "asc" }, { nama: "asc" }],
  });

  if (rts.length === 0) {
    return [];
  }

  const allAncestorPaths = Array.from(
    new Set(rts.flatMap((rt) => getAncestorPaths(rt.path)))
  );

  const ancestors = await prisma.orgUnit.findMany({
    where: { path: { in: allAncestorPaths } },
    select: { type: true, nama: true, path: true },
  });

  const byPath = new Map(ancestors.map((a) => [a.path, a]));

  return rts.map((rt) => {
    const chain = getAncestorPaths(rt.path)
      .map((p) => byPath.get(p))
      .filter((a): a is NonNullable<typeof a> => Boolean(a));

    const rwNama = chain.find((c) => c.type === OrgType.RW)?.nama ?? null;
    const kelurahanNama =
      chain.find((c) => c.type === OrgType.KELURAHAN)?.nama ?? null;
    const kecamatanNama =
      chain.find((c) => c.type === OrgType.KECAMATAN)?.nama ?? null;
    const kotaNama = chain.find((c) => c.type === OrgType.KOTA)?.nama ?? null;

    return {
      ...rt,
      rwNama,
      kelurahanNama,
      kecamatanNama,
      kotaNama,
      wilayahSuffix: buildWilayahSuffix({
        rtAlamat: rt.alamat,
        rtNama: rt.nama,
        rwNama,
        kelurahanNama,
        kecamatanNama,
        kotaNama,
      }),
    };
  });
}

export async function resolveTargetRtOrgUnit(
  user: AuthUser,
  allowedRoles: readonly Role[],
  requestedOrgUnitId?: string
): Promise<RtUnitWithWilayah> {
  const accessibleRts = await listAccessibleRtUnits(user);
  if (accessibleRts.length === 0) {
    throw new AuthError("Tidak ada unit RT aktif yang dapat diakses.", 403);
  }

  let selected: RtUnitWithWilayah | undefined;
  if (requestedOrgUnitId) {
    selected = accessibleRts.find((rt) => rt.id === requestedOrgUnitId);
    if (!selected) {
      throw new AuthError("Anda tidak memiliki akses ke unit RT tersebut.", 403);
    }
  } else if (user.primaryOrgUnit && user.primaryOrgUnit.type === OrgType.RT) {
    selected = accessibleRts.find((rt) => rt.id === user.primaryOrgUnit?.id);
  }

  if (!selected) {
    selected = accessibleRts[0];
  }

  await requireOrgAccess(selected.id, allowedRoles);
  return selected;
}

export async function updateRtWilayahSettings(
  user: AuthUser,
  input: {
    orgUnitId: string;
    namaRt: string;
    alamatWilayah: string;
  }
) {
  await requireOrgAccess(input.orgUnitId, PENGATURAN_ROLES);

  const existing = await prisma.orgUnit.findUnique({
    where: { id: input.orgUnitId },
    select: {
      id: true,
      type: true,
      nama: true,
      alamat: true,
    },
  });

  if (!existing || existing.type !== OrgType.RT) {
    throw new AuthError("Unit RT tidak ditemukan.", 404);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.orgUnit.update({
      where: { id: existing.id },
      data: {
        nama: input.namaRt,
        alamat: input.alamatWilayah,
      },
    });

    await tx.auditLog.create({
      data: {
        actorId: user.id,
        orgUnitId: existing.id,
        aksi: "UPDATE",
        entitas: "OrgUnit",
        entitasId: existing.id,
        sebelum: { nama: existing.nama, alamat: existing.alamat },
        sesudah: { nama: updated.nama, alamat: updated.alamat },
      },
    });

    return updated;
  });
}
