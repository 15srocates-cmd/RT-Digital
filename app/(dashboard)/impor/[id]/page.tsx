import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ImportPreviewClient } from "@/components/impor/import-preview-client";
import { requireActiveRole } from "@/lib/auth/rbac";
import {
  canAccessImport,
  getImportBatchDetailForUser,
} from "@/lib/services/import-kk";
import { listActiveRumahOptionsForUser } from "@/lib/services/rumah";
import {
  formatDateTimeJakarta,
  getTodayJakartaInputValue,
} from "@/lib/utils/format";

export const metadata: Metadata = {
  title: "Pratinjau Impor KK",
};

async function ImportDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveRole();
  if (!canAccessImport(user)) {
    redirect("/akses-ditolak");
  }

  const { id } = await params;
  const [detail, allActiveRumah] = await Promise.all([
    getImportBatchDetailForUser(user, id),
    listActiveRumahOptionsForUser(user),
  ]);

  if (!detail) {
    notFound();
  }

  const rtRumahOptions = allActiveRumah
    .filter((r) => r.orgUnitId === detail.orgUnitId)
    .map((r) => ({ id: r.id, kode: r.kode, alamat: r.alamat }));

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link
          href="/impor"
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          ← Kembali ke Riwayat Impor
        </Link>

        <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Pratinjau Impor: {detail.namaFile}
            </h1>
            <p className="mt-1 text-xs text-slate-500">
              {detail.orgUnit.nama} • Diunggah{" "}
              {formatDateTimeJakarta(detail.createdAt)} oleh{" "}
              {detail.dibuatOleh?.nama ?? "Pengurus"}
              {detail.meta
                ? ` • Sheet utama: ${detail.meta.mainSheetName} (header baris ${detail.meta.headerRowNumber})`
                : ""}
              {detail.meta?.verifikasiSheetName
                ? ` + ${detail.meta.verifikasiSheetName}`
                : ""}
            </p>
          </div>
          <span className="inline-flex self-start rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
            Status: {detail.status}
          </span>
        </div>

        {/* Kartu Ringkasan */}
        <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">KK Utama</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {detail.summary.totalKK}
            </p>
          </div>
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-[11px] font-medium text-slate-500">Total Jiwa</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {detail.summary.totalJiwa}
            </p>
          </div>
          <div className="rounded-xl bg-sky-50 p-3">
            <p className="text-[11px] font-medium text-sky-800">Verifikasi</p>
            <p className="mt-1 text-xl font-bold text-sky-950">
              {detail.summary.totalVerifikasi}
            </p>
          </div>
          <div className="rounded-xl bg-emerald-50 p-3">
            <p className="text-[11px] font-medium text-emerald-800">Valid</p>
            <p className="mt-1 text-xl font-bold text-emerald-950">
              {detail.summary.validGroups}
            </p>
          </div>
          <div className="rounded-xl bg-amber-50 p-3">
            <p className="text-[11px] font-medium text-amber-800">
              Tanpa NIK
            </p>
            <p className="mt-1 text-xl font-bold text-amber-950">
              {detail.summary.totalTanpaNik}
            </p>
          </div>
          <div className="rounded-xl bg-red-50 p-3">
            <p className="text-[11px] font-medium text-red-800">Error</p>
            <p className="mt-1 text-xl font-bold text-red-950">
              {detail.summary.errorGroups}
            </p>
          </div>
        </div>
      </section>

      <ImportPreviewClient
        batchId={detail.id}
        batchStatus={detail.status}
        groups={detail.groups}
        columnMappings={detail.meta?.columnMappings ?? []}
        rumahOptions={rtRumahOptions}
        defaultDate={getTodayJakartaInputValue()}
        errorGroupCount={detail.summary.errorGroups}
        validGroupCount={detail.summary.validGroups}
      />
    </div>
  );
}

export default function ImportDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-36 animate-pulse rounded-2xl bg-white" />
          <div className="h-72 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <ImportDetailContent params={props.params} />
    </Suspense>
  );
}
