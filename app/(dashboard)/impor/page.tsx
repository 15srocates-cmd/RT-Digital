import type { StatusImport } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { UploadKkForm } from "@/components/impor/upload-kk-form";
import { requireActiveRole } from "@/lib/auth/rbac";
import {
  canAccessImport,
  listImportBatchesForUser,
} from "@/lib/services/import-kk";
import { listAccessibleRtUnits } from "@/lib/services/org";
import { formatDateTimeJakarta } from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Impor Excel KK",
};

const STATUS_IMPORT_LABELS: Record<StatusImport, string> = {
  DRAFT: "Draf",
  VALIDASI: "Perlu Validasi",
  SIAP_KOMIT: "Siap Komit",
  SELESAI: "Selesai",
  GAGAL: "Dibatalkan / Gagal",
};

function getBatchBadgeClass(status: StatusImport): string {
  switch (status) {
    case "SELESAI":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "SIAP_KOMIT":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "VALIDASI":
    case "DRAFT":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "GAGAL":
      return "border-slate-200 bg-slate-100 text-slate-600";
  }
}

async function ImporContent() {
  const user = await requireActiveRole();
  if (!canAccessImport(user)) {
    redirect("/akses-ditolak");
  }

  const [rtOptions, batches] = await Promise.all([
    listAccessibleRtUnits(user),
    listImportBatchesForUser(user),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Impor Data KK (Excel)
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Unggah file rekap KK berformat <code>.xlsx</code> untuk diperiksa di
          pratinjau staging sebelum dikomit ke database.
        </p>
      </div>

      <UploadKkForm rtOptions={rtOptions} />

      <section aria-labelledby="riwayat-impor-heading" className="space-y-3">
        <h2
          id="riwayat-impor-heading"
          className="text-base font-bold text-slate-900"
        >
          Riwayat Batch Impor ({batches.length})
        </h2>

        {batches.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-slate-900">
              Belum ada riwayat impor Excel.
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Anda dapat mencoba dengan file contoh sintetis{" "}
              <code>sample-data/kk_contoh.xlsx</code>.
            </p>
          </div>
        ) : (
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Nama File</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-center">Valid / Gagal</th>
                    <th className="px-4 py-3">Waktu</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {batches.map((batch) => (
                    <tr key={batch.id}>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {batch.namaFile}
                        </p>
                        <p className="text-xs text-slate-500">
                          {batch.orgUnit.nama} •{" "}
                          {batch.dibuatOleh?.nama ?? "Pengurus"}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getBatchBadgeClass(
                            batch.status
                          )}`}
                        >
                          {STATUS_IMPORT_LABELS[batch.status]}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-center text-xs font-semibold text-slate-700">
                        {batch.berhasil} / {batch.gagal} (Total{" "}
                        {batch.totalBaris})
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500">
                        {formatDateTimeJakarta(batch.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right">
                        <Link
                          href={`/impor/${batch.id}`}
                          className="inline-flex min-h-10 items-center rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {batch.status === "SELESAI" ||
                          batch.status === "GAGAL"
                            ? "Detail"
                            : "Pratinjau & Komit"}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

export default function ImporPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-16 animate-pulse rounded-xl bg-white" />
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <ImporContent />
    </Suspense>
  );
}
