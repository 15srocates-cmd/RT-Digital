import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import {
  ArchiveRumahControl,
  EditRumahForm,
  HunianMutationActions,
  LinkKeluargaToRumahForm,
} from "@/components/rumah/rumah-detail-forms";
import { StatusHuniBadge } from "@/components/rumah/status-huni-badge";
import { requireActiveRole } from "@/lib/auth/rbac";
import { listUnlinkedKeluargaForUser } from "@/lib/services/keluarga";
import {
  canManageRumah,
  canReadRumah,
  getRumahDetailForUser,
  listActiveRumahOptionsForUser,
} from "@/lib/services/rumah";
import {
  formatDateJakarta,
  getTodayJakartaInputValue,
} from "@/lib/utils/format";
import { maskNoKK } from "@/lib/utils/privacy";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";

export const metadata: Metadata = {
  title: "Detail Rumah",
};

async function RumahDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveRole();
  if (!canReadRumah(user)) {
    redirect("/akses-ditolak");
  }

  const { id } = await params;
  const canWrite = canManageRumah(user);

  const [rumah, unlinkedKeluarga, activeRumahOptions] = await Promise.all([
    getRumahDetailForUser(user, id),
    canWrite ? listUnlinkedKeluargaForUser(user) : Promise.resolve([]),
    canWrite ? listActiveRumahOptionsForUser(user) : Promise.resolve([]),
  ]);

  if (!rumah) {
    notFound();
  }

  const defaultDate = getTodayJakartaInputValue();
  const otherRumahOptions = activeRumahOptions.filter(
    (item) => item.id !== rumah.id
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <Link
          href="/rumah"
          className="text-xs font-semibold text-emerald-700 hover:underline"
        >
          ← Kembali ke Daftar Rumah
        </Link>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {rumah.jalan
                  ? `${rumah.jalan}${rumah.nomor ? ` No. ${rumah.nomor}` : ""}`
                  : rumah.alamat}
              </h1>
              <StatusHuniBadge status={rumah.statusHuni} />
              {!rumah.aktif && (
                <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  Diarsipkan
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-700">{rumah.alamat}</p>
            <p className="mt-0.5 text-xs text-slate-500">
              {rumah.orgUnit.nama}
              {rumah.pemilikNama ? ` • Pemilik: ${rumah.pemilikNama}` : ""}
              {rumah.pemilikKontak ? ` (${rumah.pemilikKontak})` : ""}
            </p>
          </div>
        </div>

        {rumah.catatan && (
          <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
            <span className="font-semibold">Catatan:</span> {rumah.catatan}
          </p>
        )}
      </section>

      {/* Penghuni Aktif */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Penghuni Aktif ({rumah.hunianAktif.length} KK)
          </h2>
        </div>

        {rumah.hunianAktif.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-5 text-sm text-slate-600">
            Rumah ini saat ini berstatus <strong>Kosong</strong> (tidak ada KK
            penghuni aktif).
          </div>
        ) : (
          <div className="space-y-3">
            {rumah.hunianAktif.map((hunian) => (
              <div
                key={hunian.id}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/kk/${hunian.keluarga.id}`}
                      className="text-base font-bold text-emerald-800 hover:underline"
                    >
                      {hunian.keluarga.namaKepalaKeluarga ??
                        "(Belum ada kepala keluarga)"}
                    </Link>
                    <p className="mt-0.5 text-xs text-slate-600">
                      No. KK: {maskNoKK(hunian.keluarga.noKK)} •{" "}
                      {hunian.keluarga._count.anggota} jiwa
                    </p>
                  </div>
                  <div className="text-right text-xs">
                    <span className="inline-flex rounded-md bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-800">
                      {JENIS_DOMISILI_LABELS[hunian.jenisDomisili]}
                    </span>
                    <p className="mt-1 text-slate-500">
                      Mulai {formatDateJakarta(hunian.mulai)}
                    </p>
                  </div>
                </div>

                {canWrite && (
                  <HunianMutationActions
                    hunianId={hunian.id}
                    rumahId={rumah.id}
                    defaultDate={defaultDate}
                    otherRumahOptions={otherRumahOptions}
                  />
                )}
              </div>
            ))}
          </div>
        )}

        {canWrite && rumah.aktif && (
          <LinkKeluargaToRumahForm
            rumahId={rumah.id}
            unlinkedKeluarga={unlinkedKeluarga.map((item) => ({
              id: item.id,
              namaKepalaKeluarga: item.namaKepalaKeluarga,
              noKKMasked: item.noKKMasked,
              jumlahAnggota: item.jumlahAnggota,
              rtAsal: item.rtAsal,
              rwAsal: item.rwAsal,
            }))}
            defaultDate={defaultDate}
          />
        )}
      </section>

      {/* Riwayat Hunian */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Riwayat Hunian ({rumah.riwayatHunian.length})
        </h2>
        {rumah.riwayatHunian.length === 0 ? (
          <p className="text-sm text-slate-600">
            Belum ada riwayat perpindahan penghuni pada rumah ini.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {rumah.riwayatHunian.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <Link
                    href={`/kk/${item.keluarga.id}`}
                    className="font-semibold text-slate-900 hover:underline"
                  >
                    {item.keluarga.namaKepalaKeluarga ?? "KK"}
                  </Link>
                  <p className="text-xs text-slate-500">
                    {JENIS_DOMISILI_LABELS[item.jenisDomisili]}
                    {item.catatan ? ` • ${item.catatan}` : ""}
                  </p>
                </div>
                <span className="text-xs text-slate-500">
                  {formatDateJakarta(item.mulai)} —{" "}
                  {formatDateJakarta(item.selesai)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Edit & Arsip (Pengurus) */}
      {canWrite && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Ubah Data Rumah
          </h2>
          <EditRumahForm rumah={rumah} />
          <div className="border-t border-slate-200 pt-4">
            <ArchiveRumahControl rumahId={rumah.id} aktif={rumah.aktif} />
          </div>
        </section>
      )}
    </div>
  );
}

export default function RumahDetailPage(props: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl space-y-4">
          <div className="h-32 animate-pulse rounded-2xl bg-white" />
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <RumahDetailContent params={props.params} />
    </Suspense>
  );
}
