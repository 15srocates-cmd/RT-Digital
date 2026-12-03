import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ROLE_LABELS } from "@/lib/auth/constants";
import {
  getAccessibleOrgFilter,
  isWargaOnly,
  requireActiveRole,
} from "@/lib/auth/rbac";
import { prisma } from "@/lib/db/prisma";
import { listBeritaForUser } from "@/lib/services/berita";
import { canReadIuran } from "@/lib/services/iuran";
import { listKasTransaksiForUser } from "@/lib/services/kas-laporan";
import { canAccessLayanan, listLayananForUser } from "@/lib/services/layanan";
import { canReadRumah } from "@/lib/services/rumah";
import { formatDateJakarta, formatRupiah } from "@/lib/utils/format";
import {
  KATEGORI_BERITA_LABELS,
  STATUS_LAYANAN_LABELS,
} from "@/lib/validation/warga-portal";

export const metadata: Metadata = {
  title: "Dashboard",
};

const UPCOMING_MODULES = [
  {
    phase: "Fase 5",
    title: "Dashboard Lengkap & Audit Log",
    description:
      "Halaman audit log dengan filter & masking NIK, ekspor laporan CSV terbatas, serta pengujian akhir.",
  },
];

async function getOrgHierarchyNames(path: string): Promise<string[]> {
  const segments = path.split("/").filter(Boolean);
  if (segments.length === 0) {
    return [];
  }

  const paths: string[] = [];
  for (let i = 0; i < segments.length; i += 1) {
    paths.push(`/${segments.slice(0, i + 1).join("/")}`);
  }

  const units = await prisma.orgUnit.findMany({
    where: { path: { in: paths } },
    select: { nama: true, path: true },
  });

  const byPath = new Map(units.map((unit) => [unit.path, unit.nama]));
  return paths
    .map((item) => byPath.get(item))
    .filter((name): name is string => Boolean(name));
}

async function DashboardOverview() {
  const user = await requireActiveRole();
  const wargaOnly = isWargaOnly(user);
  const hasLayananAccess = canAccessLayanan(user);
  const canSeePopulationStats = !wargaOnly && canReadRumah(user);
  const canSeeFinanceStats = !wargaOnly && canReadIuran(user);
  const orgFilter = getAccessibleOrgFilter(user);

  const [
    hierarchyNames,
    recentBerita,
    recentLayanan,
    rumahCount,
    rumahKosongCount,
    kkCount,
    kkUnlinkedCount,
    wargaCount,
    kasSummary,
  ] = await Promise.all([
    user.primaryOrgUnit
      ? getOrgHierarchyNames(user.primaryOrgUnit.path)
      : Promise.resolve([]),
    listBeritaForUser(user, { limit: 3 }),
    hasLayananAccess
      ? listLayananForUser(user, { limit: 3 })
      : Promise.resolve([]),
    canSeePopulationStats
      ? prisma.rumah.count({ where: { orgUnit: orgFilter, aktif: true } })
      : Promise.resolve(0),
    canSeePopulationStats
      ? prisma.rumah.count({
          where: { orgUnit: orgFilter, aktif: true, statusHuni: "KOSONG" },
        })
      : Promise.resolve(0),
    canSeePopulationStats
      ? prisma.keluarga.count({ where: { orgUnit: orgFilter } })
      : Promise.resolve(0),
    canSeePopulationStats
      ? prisma.keluarga.count({
          where: {
            orgUnit: orgFilter,
            hunian: { none: { status: "AKTIF" } },
          },
        })
      : Promise.resolve(0),
    canSeePopulationStats
      ? prisma.warga.count({
          where: { keluarga: { orgUnit: orgFilter } },
        })
      : Promise.resolve(0),
    canSeeFinanceStats ? listKasTransaksiForUser(user) : Promise.resolve(null),
  ]);

  const activeLayananCount = recentLayanan.filter(
    (item) => item.status === "MENUNGGU" || item.status === "DIPROSES"
  ).length;

  if (wargaOnly) {
    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
                Portal Warga
              </p>
              <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                Selamat datang, {user.nama}
              </h1>
              {hierarchyNames.length > 0 && (
                <p className="mt-2 text-sm text-slate-600">
                  {hierarchyNames.join(" → ")}
                </p>
              )}
            </div>

            <div className="flex flex-wrap gap-2">
              {user.roles.map((userRole) => (
                <span
                  key={userRole.id}
                  className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
                >
                  {ROLE_LABELS[userRole.role]} ({userRole.orgUnit.nama})
                </span>
              ))}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              href="/berita"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              Baca Berita RT
            </Link>
            <Link
              href="/layanan"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              Ajukan Layanan
            </Link>
            <Link
              href="/kk"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              Keluarga Saya
            </Link>
            <Link
              href="/iuran"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50"
            >
              Tagihan Saya
            </Link>
          </div>
        </section>

        <div className="grid gap-4 lg:grid-cols-2">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Berita &amp; Pengumuman Terbaru
              </h2>
              <Link
                href="/berita"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Lihat semua
              </Link>
            </div>

            {recentBerita.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                Belum ada berita terbaru dari pengurus RT.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {recentBerita.map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center gap-2 text-xs text-slate-500">
                      <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                        {KATEGORI_BERITA_LABELS[item.kategori]}
                      </span>
                      <span>
                        {formatDateJakarta(
                          item.dipublikasiPada ?? item.createdAt
                        )}
                      </span>
                    </div>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {item.judul}
                    </p>
                    {item.ringkasan && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-slate-600">
                        {item.ringkasan}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-slate-900">
                Layanan Saya
              </h2>
              <Link
                href="/layanan"
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Kelola layanan
              </Link>
            </div>

            {recentLayanan.length === 0 ? (
              <p className="mt-3 text-sm text-slate-600">
                Belum ada pengajuan layanan. Anda dapat mengajukan surat
                pengantar, keterangan domisili, atau pengaduan melalui menu
                Layanan.
              </p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {recentLayanan.map((item) => (
                  <li key={item.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {item.judul}
                      </p>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        {STATUS_LAYANAN_LABELS[item.status]}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-500">
                      Diajukan {formatDateJakarta(item.createdAt)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
              Fase 4 Aktif • Iuran &amp; Kas RT
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
              Selamat datang, {user.nama}
            </h1>
            {hierarchyNames.length > 0 && (
              <p className="mt-2 text-sm text-slate-600">
                {hierarchyNames.join(" → ")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {user.roles.map((userRole) => (
              <span
                key={userRole.id}
                className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800"
              >
                {ROLE_LABELS[userRole.role]} ({userRole.orgUnit.nama})
              </span>
            ))}
          </div>
        </div>

        {canSeePopulationStats && (
          <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Link
              href="/rumah"
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <p className="text-xs font-medium text-slate-500">Rumah Aktif</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {rumahCount}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {rumahKosongCount} kosong
              </p>
            </Link>

            <Link
              href="/kk"
              className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
            >
              <p className="text-xs font-medium text-slate-500">Total KK</p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {kkCount}
              </p>
              <p className="mt-0.5 text-xs text-slate-600">
                {wargaCount} jiwa tercatat
              </p>
            </Link>

            <Link
              href="/kk/belum-tertaut"
              className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 transition-colors hover:border-amber-300 hover:bg-amber-50"
            >
              <p className="text-xs font-medium text-amber-800">
                KK Belum Tertaut
              </p>
              <p className="mt-1 text-2xl font-bold text-amber-950">
                {kkUnlinkedCount}
              </p>
              <p className="mt-0.5 text-xs text-amber-800">Buka antrean →</p>
            </Link>

            {kasSummary && (
              <Link
                href="/laporan"
                className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50"
              >
                <p className="text-xs font-medium text-emerald-800">
                  Saldo Kas RT
                </p>
                <p className="mt-1 text-xl font-bold text-emerald-950">
                  {formatRupiah(kasSummary.saldo)}
                </p>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Buka laporan →
                </p>
              </Link>
            )}

            {hasLayananAccess && (
              <Link
                href="/layanan"
                className="rounded-xl border border-slate-200 bg-slate-50 p-4 transition-colors hover:border-emerald-300 hover:bg-emerald-50/40"
              >
                <p className="text-xs font-medium text-slate-500">
                  Layanan Warga Aktif
                </p>
                <p className="mt-1 text-2xl font-bold text-slate-900">
                  {activeLayananCount}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">
                  Perlu tindak lanjut →
                </p>
              </Link>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="roadmap-heading" className="space-y-3">
        <h2
          id="roadmap-heading"
          className="text-base font-semibold text-slate-900"
        >
          Modul MVP Berikutnya
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {UPCOMING_MODULES.map((mod) => (
            <div
              key={mod.phase}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  {mod.title}
                </h3>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  {mod.phase}
                </span>
              </div>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {mod.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function DashboardFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="h-44 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
        <div className="h-32 animate-pulse rounded-xl border border-slate-200 bg-white" />
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardFallback />}>
      <DashboardOverview />
    </Suspense>
  );
}
