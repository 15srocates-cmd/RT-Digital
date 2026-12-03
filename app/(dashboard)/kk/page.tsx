import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { isWargaOnly, requireActiveRole } from "@/lib/auth/rbac";
import {
  canManageKeluarga,
  canReadAllKeluarga,
  listKeluargaForUser,
  listUnlinkedKeluargaForUser,
  type KeluargaListFilter,
} from "@/lib/services/keluarga";
import {
  STATUS_DATA_LABELS,
  STATUS_WILAYAH_LABELS,
} from "@/lib/validation/keluarga";

export const metadata: Metadata = {
  title: "KK & Warga",
};

const FILTER_OPTIONS: Array<{ value: KeluargaListFilter; label: string }> = [
  { value: "SEMUA", label: "Semua KK" },
  { value: "TERTAUT", label: "Sudah Tertaut Rumah" },
  { value: "BELUM_TERTAUT", label: "Belum Tertaut Rumah" },
  { value: "LUAR_WILAYAH", label: "Luar Wilayah" },
  { value: "DATA_SEBAGIAN", label: "Data Sebagian" },
];

function parseFilter(raw: string | undefined): KeluargaListFilter {
  if (
    raw === "TERTAUT" ||
    raw === "BELUM_TERTAUT" ||
    raw === "LUAR_WILAYAH" ||
    raw === "DATA_SEBAGIAN"
  ) {
    return raw;
  }
  return "SEMUA";
}

async function KeluargaListContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const user = await requireActiveRole();

  if (isWargaOnly(user)) {
    if (user.keluargaId) {
      redirect(`/kk/${user.keluargaId}`);
    }

    return (
      <div className="mx-auto max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <h1 className="text-xl font-bold text-slate-900">Keluarga Saya</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Akun Anda belum ditautkan ke data Kartu Keluarga (KK) oleh pengurus
          RT. Silakan hubungi Ketua atau Sekretaris RT agar akun Anda ditautkan
          ke KK keluarga Anda.
        </p>
      </div>
    );
  }

  if (!canReadAllKeluarga(user)) {
    redirect("/akses-ditolak");
  }

  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const filter = parseFilter(params.filter);
  const canWrite = canManageKeluarga(user);

  const [kkList, unlinkedList] = await Promise.all([
    listKeluargaForUser(user, { q, filter }),
    listUnlinkedKeluargaForUser(user),
  ]);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Data KK &amp; Warga
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Daftar Kartu Keluarga dan penempatannya pada rumah di wilayah RT.
            Nomor KK dan NIK disamarkan pada tampilan daftar.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href="/kk/belum-tertaut"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
          >
            Belum Tertaut ({unlinkedList.length})
          </Link>
          {canWrite && (
            <Link
              href="/kk/baru"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              + Tambah KK
            </Link>
          )}
        </div>
      </div>

      {/* Pencarian & Filter */}
      <form
        method="get"
        className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row"
      >
        <input
          type="search"
          name="q"
          defaultValue={q}
          placeholder="Cari nama kepala keluarga, anggota, atau nomor KK..."
          className="block min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900"
        />
        <select
          name="filter"
          defaultValue={filter}
          className="block min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 sm:w-56"
        >
          {FILTER_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Terapkan
        </button>
      </form>

      {/* Tabel KK */}
      {kkList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-base font-semibold text-slate-900">
            Belum ada data KK yang sesuai
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Tambahkan KK secara manual sekarang, atau impor dari Excel pada Fase
            3.
          </p>
          {canWrite && (
            <Link
              href="/kk/baru"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              + Tambah KK Pertama
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Kepala Keluarga</th>
                  <th className="px-4 py-3">No. KK</th>
                  <th className="px-4 py-3 text-center">Anggota</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Rumah Aktif</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {kkList.map((kk) => (
                  <tr key={kk.id} className="bg-white">
                    <td className="px-4 py-3.5 font-semibold text-slate-900">
                      {kk.namaKepalaKeluarga}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 font-mono text-xs text-slate-700">
                      {kk.noKKMasked}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-center font-semibold text-slate-900">
                      {kk.jumlahAnggota}
                    </td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-wrap gap-1.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {STATUS_WILAYAH_LABELS[kk.statusWilayah]}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-xs font-medium ${
                            kk.statusData === "LENGKAP"
                              ? "bg-emerald-50 text-emerald-800"
                              : "bg-amber-50 text-amber-800"
                          }`}
                        >
                          {STATUS_DATA_LABELS[kk.statusData]}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-sm">
                      {kk.hunianAktif ? (
                        <Link
                          href={`/rumah/${kk.hunianAktif.rumah.id}`}
                          className="font-semibold text-emerald-700 hover:underline"
                        >
                          {kk.hunianAktif.rumah.alamat}
                        </Link>
                      ) : (
                        <span className="text-xs font-medium text-amber-700">
                          Belum tertaut
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-right">
                      <Link
                        href={`/kk/${kk.id}`}
                        className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        Detail
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function KeluargaPage(props: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-16 animate-pulse rounded-xl bg-white" />
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <KeluargaListContent searchParams={props.searchParams} />
    </Suspense>
  );
}
