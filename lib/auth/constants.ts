import type { Role } from "@prisma/client";

export const SESSION_COOKIE_NAME = "rt_session";
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 hari

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: "Super Admin",
  ADMIN_KOTA: "Admin Kota",
  KETUA_RW: "Ketua RW",
  OPERATOR_KELURAHAN: "Operator Kelurahan",
  KETUA_RT: "Ketua RT",
  SEKRETARIS_RT: "Sekretaris RT",
  BENDAHARA_RT: "Bendahara RT",
  WARGA: "Warga",
};

export type NavIconKey =
  | "dashboard"
  | "berita"
  | "layanan"
  | "rumah"
  | "kk"
  | "impor"
  | "iuran"
  | "laporan"
  | "pengaturan"
  | "audit";

export interface NavItemConfig {
  href: string;
  label: string;
  wargaLabel?: string;
  icon: NavIconKey;
  allowedRoles: readonly Role[];
  availableInPhase1: boolean;
  phaseLabel?: string;
}

/**
 * Matriks akses navigasi sesuai docs/UI-FLOWS.md bagian 3.
 * Item non-Fase 1 ditampilkan bertanda fase agar pengurus memahami peta fitur
 * tanpa membuka route yang belum diimplementasikan.
 */
export const NAV_ITEMS: readonly NavItemConfig[] = [
  {
    href: "/dashboard",
    label: "Dashboard",
    icon: "dashboard",
    allowedRoles: [
      "SUPER_ADMIN",
      "KETUA_RT",
      "SEKRETARIS_RT",
      "BENDAHARA_RT",
      "KETUA_RW",
      "OPERATOR_KELURAHAN",
      "ADMIN_KOTA",
      "WARGA",
    ],
    availableInPhase1: true,
  },
  {
    href: "/berita",
    label: "Berita",
    icon: "berita",
    allowedRoles: [
      "SUPER_ADMIN",
      "KETUA_RT",
      "SEKRETARIS_RT",
      "BENDAHARA_RT",
      "KETUA_RW",
      "OPERATOR_KELURAHAN",
      "ADMIN_KOTA",
      "WARGA",
    ],
    availableInPhase1: true,
  },
  {
    href: "/layanan",
    label: "Layanan",
    icon: "layanan",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT", "SEKRETARIS_RT", "WARGA"],
    availableInPhase1: true,
  },
  {
    href: "/rumah",
    label: "Rumah",
    icon: "rumah",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT", "SEKRETARIS_RT", "BENDAHARA_RT"],
    availableInPhase1: true,
  },
  {
    href: "/kk",
    label: "KK & Warga",
    wargaLabel: "Keluarga Saya",
    icon: "kk",
    allowedRoles: [
      "SUPER_ADMIN",
      "KETUA_RT",
      "SEKRETARIS_RT",
      "BENDAHARA_RT",
      "WARGA",
    ],
    availableInPhase1: true,
  },
  {
    href: "/impor",
    label: "Impor",
    icon: "impor",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT", "SEKRETARIS_RT"],
    availableInPhase1: true,
  },
  {
    href: "/iuran",
    label: "Iuran",
    wargaLabel: "Tagihan Saya",
    icon: "iuran",
    allowedRoles: [
      "SUPER_ADMIN",
      "KETUA_RT",
      "SEKRETARIS_RT",
      "BENDAHARA_RT",
      "WARGA",
    ],
    availableInPhase1: true,
  },
  {
    href: "/laporan",
    label: "Laporan",
    icon: "laporan",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT", "SEKRETARIS_RT", "BENDAHARA_RT"],
    availableInPhase1: true,
  },
  {
    href: "/pengaturan",
    label: "Pengaturan",
    icon: "pengaturan",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT"],
    availableInPhase1: true,
  },
  {
    href: "/audit",
    label: "Audit",
    icon: "audit",
    allowedRoles: ["SUPER_ADMIN", "KETUA_RT"],
    availableInPhase1: false,
    phaseLabel: "Fase 5",
  },
];
