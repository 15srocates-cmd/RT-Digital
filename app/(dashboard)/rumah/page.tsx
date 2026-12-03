import type { StatusHuni } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { StatusHuniBadge } from "@/components/rumah/status-huni-badge";
import { requireActiveRole } from "@/lib/auth/rbac";
import { canManagePengaturan } from "@/lib/services/org";
import {
  canManageRumah,
  canReadRumah,
  listRumahForUser,
} from "@/lib/services/rumah";
import { STATUS_HUNI_LABELS } from "@/lib/validation/rumah";

export const metadata: Metadata = {
  title: "Master Rumah",
};

const STATUS_OPTIONS: Array<{ value: StatusHuni | "SEMUA"; label: string }> = [
  { value: "SEMUA", label: "Semua" },
  { value: "TETAP", label: STATUS_HUNI_LABELS.TETAP },
  { value: "SEMENTARA", label: STATUS_HUNI_LABELS.SEMENTARA },
  { value: "KOSONG", label: STATUS_HUNI_LABELS.KOSONG },
  { value: "CAMPURAN", label: STATUS_HUNI_LABELS.CAMPURAN },
];

function parseStatusParam(raw: string | undefined): StatusHuni | "SEMUA" {
  if (
    raw === "TETAP" ||
    raw === "SEMENTARA" ||
    raw === "KOSONG" ||
    raw === "CAMPURAN"
  ) {
    return raw;
  }
  return "SEMUA";
}

async function RumahListContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; arsip?: string }>;
}) {
  const user = await requireActiveRole();
  if (!canReadRumah(user)) {
    redirect("/akses-ditolak");
  }

  const params = await searchParams;
  const q = params.q?.trim() ?? "";
  const status = parseStatusParam(params.status);
  const includeArchived = params.arsip === "1";

  const canWrite = canManageRumah(user);
  const canEditWilayah = canManagePengaturan(user);
  const rumahList = await listRumahForUser(user, {
    q,
    status,
    includeArchived,
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Master Rumah
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Data rumah sebagai akar pendataan RT. Status hunian dihitung
            otomatis dari KK penghuni aktif.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {canEditWilayah && (
            <Link
              href="/pengaturan"
              className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
            >
              Atur Wilayah RT
            </Link>
          )}
          {canWrite && (
            <Link
              href="/rumah/baru"
              className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800"
            >
              + Tambah Rumah
            </Link>
          )}
        </div>
      </div>

      {/* Pencarian & Filter */}
      <form
        method="get"
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="search"
            name="q"
            defaultValue={q}
            placeholder="Cari nama jalan/gang, alamat, atau nama pemilik..."
            className="block min-h-11 flex-1 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
          />
          <select
            name="status"
            defaultValue={status}
            className="block min-h-11 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none sm:w-56"
          >
            {STATUS_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Status: {opt.label}
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="min-h-11 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Terapkan
          </button>
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600">
          <input
            type="checkbox"
            name="arsip"
            value="1"
            defaultChecked={includeArchived}
            className="h-4 w-4 rounded border-slate-300 text-emerald-700"
          />
          <span>Tampilkan juga rumah yang sudah diarsipkan</span>
        </label>
      </form>

      {/* Daftar Rumah */}
      {rumahList.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-base font-semibold text-slate-900">
            Belum ada rumah yang sesuai
          </p>
          <p className="mt-1 text-sm text-slate-600">
            Mulai dengan menambahkan rumah pertama. Isi nama Jalan atau Gang dan
            nomor rumah (opsional).
          </p>
          {canWrite && (
            <Link
              href="/rumah/baru"
              className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              + Tambah Rumah Pertama
            </Link>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="px-4 py-3">Jalan / Gang &amp; Alamat</th>
                  <th className="px-4 py-3">Status Hunian</th>
                  <th className="px-4 py-3 text-center">KK</th>
                  <th className="px-4 py-3 text-center">Jiwa</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rumahList.map((rumah) => {
                  const title = rumah.jalan
                    ? `${rumah.jalan}${rumah.nomor ? ` No. ${rumah.nomor}` : ""}`
                    : rumah.alamat;
                  return (
                    <tr
                      key={rumah.id}
                      className={rumah.aktif ? "bg-white" : "bg-slate-50/70"}
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-slate-900">
                            {title}
                          </p>
                          {!rumah.aktif && (
                            <span className="inline-block rounded bg-slate-200 px-1.5 py-0.5 text-[10px] font-semibold text-slate-700">
                              ARSIP
                            </span>
                          )}
                        </div>
                        {rumah.penghuniRingkas.length > 0 ? (
                          <p className="mt-0.5 text-xs text-slate-500">
                            Penghuni: {rumah.penghuniRingkas.join(", ")}
                          </p>
                        ) : rumah.pemilikNama ? (
                          <p className="mt-0.5 text-xs text-slate-500">
                            Pemilik: {rumah.pemilikNama}
                          </p>
                        ) : (
                          <p className="mt-0.5 text-xs text-slate-500">
                            {rumah.alamat}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusHuniBadge status={rumah.statusHuni} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center font-semibold text-slate-900">
                        {rumah.jumlahKK}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center font-semibold text-slate-900">
                        {rumah.jumlahJiwa}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Link
                          href={`/rumah/${rumah.id}`}
                          className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Detail
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

export default function RumahPage(props: {
  searchParams: Promise<{ q?: string; status?: string; arsip?: string }>;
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
      <RumahListContent searchParams={props.searchParams} />
    </Suspense>
  );
}
