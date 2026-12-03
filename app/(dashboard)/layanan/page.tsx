import type { StatusLayanan } from "@prisma/client";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { updateLayananStatusAction } from "@/app/actions/layanan";
import { CreateLayananForm } from "@/components/layanan/create-layanan-form";
import { isWargaOnly, requireActiveRole } from "@/lib/auth/rbac";
import {
  canAccessLayanan,
  canManageLayanan,
  listLayananForUser,
} from "@/lib/services/layanan";
import { formatDateTimeJakarta } from "@/lib/utils/format";
import {
  JENIS_LAYANAN_LABELS,
  STATUS_LAYANAN_LABELS,
} from "@/lib/validation/warga-portal";

export const metadata: Metadata = {
  title: "Layanan Warga",
};

function getLayananStatusBadgeClass(status: StatusLayanan): string {
  switch (status) {
    case "MENUNGGU":
      return "border-amber-200 bg-amber-50 text-amber-800";
    case "DIPROSES":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "SELESAI":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "DITOLAK":
      return "border-red-200 bg-red-50 text-red-800";
  }
}

async function LayananContent() {
  const user = await requireActiveRole();
  if (!canAccessLayanan(user)) {
    redirect("/akses-ditolak");
  }

  const isManager = canManageLayanan(user);
  const wargaOnly = isWargaOnly(user);
  const layananList = await listLayananForUser(user);

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900">
          Layanan Warga
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          {isManager
            ? "Pantau dan tindak lanjuti pengajuan surat pengantar, keterangan domisili, dan pengaduan warga RT."
            : "Ajukan surat pengantar, keterangan domisili, atau pengaduan lingkungan dan pantau statusnya di sini."}
        </p>
      </div>

      {wargaOnly && <CreateLayananForm />}

      <section aria-labelledby="daftar-layanan-heading" className="space-y-4">
        <h2
          id="daftar-layanan-heading"
          className="text-base font-semibold text-slate-900"
        >
          {isManager
            ? `Pengajuan Masuk (${layananList.length})`
            : `Riwayat Pengajuan Saya (${layananList.length})`}
        </h2>

        {layananList.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
            <p className="text-sm font-medium text-slate-900">
              {isManager
                ? "Belum ada pengajuan layanan dari warga."
                : "Anda belum memiliki pengajuan layanan."}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              {isManager
                ? "Pengajuan yang dikirim warga akan tampil di sini untuk diproses."
                : "Gunakan formulir di atas untuk mengirim pengajuan layanan pertama Anda."}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {layananList.map((item) => (
              <article
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                      {JENIS_LAYANAN_LABELS[item.jenis]}
                    </span>
                    <span
                      className={`inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold ${getLayananStatusBadgeClass(
                        item.status
                      )}`}
                    >
                      {STATUS_LAYANAN_LABELS[item.status]}
                    </span>
                  </div>
                  <span className="text-xs text-slate-500">
                    {formatDateTimeJakarta(item.createdAt)}
                  </span>
                </div>

                <h3 className="mt-3 text-base font-bold text-slate-900">
                  {item.judul}
                </h3>

                {isManager && (
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    Pemohon: {item.pemohon.nama} ({item.orgUnit.nama})
                  </p>
                )}

                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">
                  {item.keterangan}
                </p>

                {item.catatanPengurus && (
                  <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-sm text-emerald-950">
                    <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                      Tanggapan Pengurus
                      {item.diprosesOleh ? ` (${item.diprosesOleh.nama})` : ""}
                    </p>
                    <p className="mt-1 whitespace-pre-line">
                      {item.catatanPengurus}
                    </p>
                    {item.diprosesPada && (
                      <p className="mt-1 text-xs text-emerald-800/80">
                        Diperbarui: {formatDateTimeJakarta(item.diprosesPada)}
                      </p>
                    )}
                  </div>
                )}

                {isManager && (
                  <form
                    action={updateLayananStatusAction}
                    className="mt-4 space-y-3 border-t border-slate-100 pt-4"
                  >
                    <input type="hidden" name="layananId" value={item.id} />
                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <label
                          htmlFor={`status-${item.id}`}
                          className="block text-xs font-medium text-slate-700"
                        >
                          Ubah Status
                        </label>
                        <select
                          id={`status-${item.id}`}
                          name="status"
                          defaultValue={item.status}
                          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        >
                          {Object.entries(STATUS_LAYANAN_LABELS).map(
                            ([value, label]) => (
                              <option key={value} value={value}>
                                {label}
                              </option>
                            )
                          )}
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label
                          htmlFor={`catatan-${item.id}`}
                          className="block text-xs font-medium text-slate-700"
                        >
                          Catatan Tanggapan untuk Warga
                        </label>
                        <input
                          id={`catatan-${item.id}`}
                          name="catatanPengurus"
                          type="text"
                          defaultValue={item.catatanPengurus ?? ""}
                          placeholder="Contoh: Surat siap diambil di rumah Ketua RT pukul 19.00"
                          className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      className="min-h-11 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-800"
                    >
                      Simpan Pembaruan
                    </button>
                  </form>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function LayananFallback() {
  return (
    <div className="mx-auto max-w-5xl space-y-4">
      <div className="h-16 animate-pulse rounded-xl bg-white" />
      <div className="h-56 animate-pulse rounded-2xl bg-white" />
    </div>
  );
}

export default function LayananPage() {
  return (
    <Suspense fallback={<LayananFallback />}>
      <LayananContent />
    </Suspense>
  );
}
