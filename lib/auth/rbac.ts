import { OrgType, Prisma, Role } from "@prisma/client";
import { redirect } from "next/navigation";
import { cache } from "react";
import { prisma } from "@/lib/db/prisma";
import { NAV_ITEMS, type NavItemConfig } from "./constants";
import { getSession } from "./session";

export class AuthError extends Error {
  readonly statusCode: 401 | 403 | 404;

  constructor(message: string, statusCode: 401 | 403 | 404) {
    super(message);
    this.name = "AuthError";
    this.statusCode = statusCode;
  }
}

export interface AuthOrgUnit {
  id: string;
  type: OrgType;
  kode: string;
  nama: string;
  path: string;
  alamat: string | null;
}

export interface AuthUserRole {
  id: string;
  role: Role;
  orgUnitId: string;
  orgUnit: AuthOrgUnit;
}

export interface AuthUser {
  id: string;
  nama: string;
  keluargaId: string | null;
  roles: AuthUserRole[];
  primaryOrgUnit: AuthOrgUnit | null;
}

export function isPathWithinScope(
  roleOrgPath: string,
  targetOrgPath: string
): boolean {
  return (
    targetOrgPath === roleOrgPath ||
    targetOrgPath.startsWith(`${roleOrgPath}/`)
  );
}

function selectPrimaryOrgUnit(roles: AuthUserRole[]): AuthOrgUnit | null {
  if (roles.length === 0) {
    return null;
  }

  const rtRole = roles.find((item) => item.orgUnit.type === OrgType.RT);
  if (rtRole) {
    return rtRole.orgUnit;
  }

  return roles[0].orgUnit;
}

export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const session = await getSession();
  if (!session) {
    return null;
  }

  const now = new Date();
  const user = await prisma.user.findUnique({
    where: { id: session.userId },
    select: {
      id: true,
      nama: true,
      keluargaId: true,
      aktif: true,
      roles: {
        where: {
          aktif: true,
          mulai: { lte: now },
          OR: [{ selesai: null }, { selesai: { gt: now } }],
          orgUnit: { aktif: true },
        },
        select: {
          id: true,
          role: true,
          orgUnitId: true,
          orgUnit: {
            select: {
              id: true,
              type: true,
              kode: true,
              nama: true,
              path: true,
              alamat: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!user || !user.aktif) {
    return null;
  }

  return {
    id: user.id,
    nama: user.nama,
    keluargaId: user.keluargaId,
    roles: user.roles,
    primaryOrgUnit: selectPrimaryOrgUnit(user.roles),
  };
});

export async function requireAuth(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Memastikan pengguna sudah login dan memiliki minimal satu peran aktif.
 * Pengguna tanpa peran aktif ditolak mengakses halaman RT.
 */
export async function requireActiveRole(): Promise<AuthUser> {
  const user = await requireAuth();
  if (user.roles.length === 0) {
    redirect("/akses-ditolak");
  }
  return user;
}

export function isSuperAdmin(user: AuthUser): boolean {
  return user.roles.some((item) => item.role === Role.SUPER_ADMIN);
}

export function isWargaOnly(user: AuthUser): boolean {
  return (
    user.roles.length > 0 &&
    user.roles.every((item) => item.role === Role.WARGA)
  );
}

export function hasAnyRole(
  user: AuthUser,
  allowedRoles: readonly Role[]
): boolean {
  if (user.roles.length === 0) {
    return false;
  }

  if (isSuperAdmin(user) && allowedRoles.includes(Role.SUPER_ADMIN)) {
    return true;
  }

  return user.roles.some((item) => allowedRoles.includes(item.role));
}

function roleCoversOrgUnit(
  userRole: AuthUserRole,
  targetOrg: Pick<AuthOrgUnit, "id" | "path">
): boolean {
  if (userRole.role === Role.SUPER_ADMIN) {
    return true;
  }

  if (userRole.orgUnit.type === OrgType.RT) {
    return userRole.orgUnitId === targetOrg.id;
  }

  return isPathWithinScope(userRole.orgUnit.path, targetOrg.path);
}

export interface GuardOptions {
  orgUnitId?: string;
  redirectOnFail?: boolean;
}

export async function requireRole(
  allowedRoles: readonly Role[],
  options: GuardOptions = {}
): Promise<AuthUser> {
  const { orgUnitId, redirectOnFail = false } = options;

  if (orgUnitId) {
    const result = await requireOrgAccess(orgUnitId, allowedRoles, {
      redirectOnFail,
    });
    return result.user;
  }

  const user = await getCurrentUser();
  if (!user) {
    if (redirectOnFail) {
      redirect("/login");
    }
    throw new AuthError("Sesi tidak valid. Silakan masuk kembali.", 401);
  }

  const allowed =
    isSuperAdmin(user) ||
    user.roles.some((item) => allowedRoles.includes(item.role));

  if (!allowed) {
    if (redirectOnFail) {
      redirect("/akses-ditolak");
    }
    throw new AuthError(
      "Anda tidak memiliki peran yang diperlukan untuk aksi ini.",
      403
    );
  }

  return user;
}

export async function requireOrgAccess(
  targetOrgUnitId: string,
  allowedRoles?: readonly Role[],
  options: { redirectOnFail?: boolean } = {}
): Promise<{ user: AuthUser; orgUnit: AuthOrgUnit }> {
  const { redirectOnFail = false } = options;

  const user = await getCurrentUser();
  if (!user) {
    if (redirectOnFail) {
      redirect("/login");
    }
    throw new AuthError("Sesi tidak valid. Silakan masuk kembali.", 401);
  }

  const targetOrg = await prisma.orgUnit.findFirst({
    where: { id: targetOrgUnitId, aktif: true },
    select: {
      id: true,
      type: true,
      kode: true,
      nama: true,
      path: true,
      alamat: true,
    },
  });

  if (!targetOrg) {
    throw new AuthError("Unit organisasi tidak ditemukan.", 404);
  }

  const authorized = user.roles.some((userRole) => {
    if (userRole.role === Role.SUPER_ADMIN) {
      return !allowedRoles || allowedRoles.includes(Role.SUPER_ADMIN);
    }

    const roleMatches = !allowedRoles || allowedRoles.includes(userRole.role);
    if (!roleMatches) {
      return false;
    }

    return roleCoversOrgUnit(userRole, targetOrg);
  });

  if (!authorized) {
    if (redirectOnFail) {
      redirect("/akses-ditolak");
    }
    throw new AuthError(
      "Anda tidak memiliki akses ke unit organisasi ini.",
      403
    );
  }

  return { user, orgUnit: targetOrg };
}

/**
 * Memastikan akses ke data Keluarga tertentu:
 * - Pengguna dengan peran WARGA saja hanya boleh mengakses keluarga miliknya sendiri (`user.keluargaId`).
 * - Pengurus/admin dicek sesuai cakupan organisasi keluarga tersebut.
 */
export async function requireKeluargaAccess(
  targetKeluargaId: string,
  options: { redirectOnFail?: boolean } = {}
): Promise<AuthUser> {
  const { redirectOnFail = false } = options;

  const user = await getCurrentUser();
  if (!user) {
    if (redirectOnFail) {
      redirect("/login");
    }
    throw new AuthError("Sesi tidak valid. Silakan masuk kembali.", 401);
  }

  const keluarga = await prisma.keluarga.findUnique({
    where: { id: targetKeluargaId },
    select: { id: true, orgUnitId: true },
  });

  if (!keluarga) {
    throw new AuthError("Data keluarga tidak ditemukan.", 404);
  }

  if (isWargaOnly(user)) {
    if (user.keluargaId !== keluarga.id) {
      if (redirectOnFail) {
        redirect("/akses-ditolak");
      }
      throw new AuthError(
        "Anda hanya dapat mengakses data keluarga Anda sendiri.",
        403
      );
    }
    return user;
  }

  if (isSuperAdmin(user) || user.keluargaId === keluarga.id) {
    return user;
  }

  if (keluarga.orgUnitId) {
    await requireOrgAccess(
      keluarga.orgUnitId,
      [
        Role.SUPER_ADMIN,
        Role.ADMIN_KOTA,
        Role.OPERATOR_KELURAHAN,
        Role.KETUA_RW,
        Role.KETUA_RT,
        Role.SEKRETARIS_RT,
        Role.BENDAHARA_RT,
      ],
      { redirectOnFail }
    );
    return user;
  }

  if (redirectOnFail) {
    redirect("/akses-ditolak");
  }
  throw new AuthError("Anda tidak memiliki akses ke data keluarga ini.", 403);
}

/**
 * Menghasilkan filter Prisma untuk membatasi query operasional sesuai cakupan OrgUnit pengguna.
 */
export function getAccessibleOrgFilter(
  user: AuthUser
): Prisma.OrgUnitWhereInput {
  if (user.roles.length === 0) {
    return { id: { in: [] } };
  }

  if (isSuperAdmin(user)) {
    return { aktif: true };
  }

  const conditions: Prisma.OrgUnitWhereInput[] = user.roles.map((userRole) => {
    if (userRole.orgUnit.type === OrgType.RT) {
      return { id: userRole.orgUnitId, aktif: true };
    }

    return {
      aktif: true,
      OR: [
        { id: userRole.orgUnitId },
        { path: { startsWith: `${userRole.orgUnit.path}/` } },
      ],
    };
  });

  return { OR: conditions };
}

export function getNavItemsForUser(user: AuthUser): NavItemConfig[] {
  if (user.roles.length === 0) {
    return [];
  }

  const wargaOnly = isWargaOnly(user);
  const activeRoles = new Set(user.roles.map((item) => item.role));
  return NAV_ITEMS.filter((item) =>
    item.allowedRoles.some((role) => activeRoles.has(role))
  ).map((item) =>
    wargaOnly && item.wargaLabel ? { ...item, label: item.wargaLabel } : item
  );
}
