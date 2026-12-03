import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { LinkRumahToKeluargaForm } from "@/components/kk/kk-detail-forms";
import { requireActiveRole } from "@/lib/auth/rbac";
import {
  canManageKeluarga,
  canReadAllKeluarga,
  listUnlinkedKeluargaForUser,
} from "@/lib/services/keluarga";
import { listActiveRumahOptionsForUser } from "@/lib/services/rumah";
import { getTodayJakartaInputValue } from "@/lib/utils/format";
import { STATUS_WILAYAH_LABELS } from "@/lib/validation/keluarga";

export const metadata: Metadata = {
  title: "KK Belum Tertaut",
};

async function UnlinkedQueueContent() {
  const user = await requireActiveRole();
  if (!canReadAllKeluarga(user)) {
    redirect("/akses-ditolak");
  }

  const canWrite = canManageKeluarga(user);
  const [unlinkedList, rumahOptions] = await Promise.all([
    listUnlinkedKeluargaForUser(user),
    listActiveRumahOptionsForUser(user),
  ]);

  const defaultDate = getTodayJakartaInputValue();

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/kk"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            ← Kembali ke Daftar KK
          </Link>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Antrean KK Belum Tertaut ({unlinkedList.length})
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Tautkan KK ke rumah agar status hunian dan iuran RT dapat dihitung
            dengan akurat.
          </p>
        </div>

        {canWrite && (
          <Link
            href="/rumah/baru"
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            + Buat Rumah Baru
          </Link>
        )}
      </div>

      {unlinkedList.length === 0 ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center">
          <p className="text-base font-semibold text-emerald-950">
            Semua KK sudah tertaut ke rumah!
          </p>
          <p className="mt-1 text-sm text-emerald-800">
            Tidak ada antrean penempatan KK saat ini.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {unlinkedList.map((kk) => (
            <article
              key={kk.id}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <Link
                    href={`/kk/${kk.id}`}
                    className="text-base font-bold text-slate-900 hover:text-emerald-700 hover:underline"
                  >
                    {kk.namaKepalaKeluarga}
                  </Link>
                  <p className="mt-0.5 text-xs text-slate-600">
                    No. KK: {kk.noKKMasked} • {kk.jumlahAnggota} jiwa
                    {kk.rtAsal || kk.rwAsal
                      ? ` • Asal RT ${kk.rtAsal ?? "-"}/RW ${kk.rwAsal ?? "-"}`
                      : ""}
                  </p>
                </div>
                <span className="rounded-md bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {STATUS_WILAYAH_LABELS[kk.statusWilayah]}
                </span>
              </div>

              {canWrite && (
                <LinkRumahToKeluargaForm
                  keluargaId={kk.id}
                  rumahOptions={rumahOptions}
                  defaultDate={defaultDate}
                  compact
                />
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

export default function UnlinkedKeluargaPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-16 animate-pulse rounded-xl bg-white" />
          <div className="h-56 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <UnlinkedQueueContent />
    </Suspense>
  );
}
