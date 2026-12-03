import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { deleteWargaAction } from "@/app/actions/keluarga";
import {
  AddWargaForm,
  EditKeluargaForm,
  LinkRumahToKeluargaForm,
  LinkWargaAccountForm,
} from "@/components/kk/kk-detail-forms";
import { HunianMutationActions } from "@/components/rumah/rumah-detail-forms";
import { isWargaOnly, requireActiveRole } from "@/lib/auth/rbac";
import {
  canManageKeluarga,
  getKeluargaDetailForUser,
  listLinkableWargaUsers,
} from "@/lib/services/keluarga";
import { listActiveRumahOptionsForUser } from "@/lib/services/rumah";
import {
  formatDateJakarta,
  getTodayJakartaInputValue,
} from "@/lib/utils/format";
import {
  JENIS_KELAMIN_LABELS,
  STATUS_DATA_LABELS,
  STATUS_WILAYAH_LABELS,
} from "@/lib/validation/keluarga";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";

export const metadata: Metadata = {
  title: "Detail KK",
};

async function KeluargaDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await requireActiveRole();
  const { id } = await params;

  const canWrite = canManageKeluarga(user);
  const wargaOnly = isWargaOnly(user);

  const keluarga = await getKeluargaDetailForUser(user, id);
  if (!keluarga) {
    notFound();
  }

  const [rumahOptions, linkableUsers] = await Promise.all([
    canWrite ? listActiveRumahOptionsForUser(user) : Promise.resolve([]),
    canWrite
      ? listLinkableWargaUsers(user, keluarga.orgUnitId)
      : Promise.resolve([]),
  ]);

  const defaultDate = getTodayJakartaInputValue();
  const otherRumahOptions = keluarga.hunianAktif
    ? rumahOptions.filter((item) => item.id !== keluarga.hunianAktif?.rumah.id)
    : rumahOptions;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      {/* Header */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        {!wargaOnly && (
          <Link
            href="/kk"
            className="text-xs font-semibold text-emerald-700 hover:underline"
          >
            ← Kembali ke Daftar KK
          </Link>
        )}

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {keluarga.namaKepalaKeluarga}
            </h1>
            <p className="mt-1 font-mono text-sm text-slate-600">
              No. KK: {keluarga.noKKMasked}
            </p>
            {(keluarga.alamatKK || keluarga.rtAsal || keluarga.rwAsal) && (
              <p className="mt-1 text-xs text-slate-500">
                Alamat KK Asal: {keluarga.alamatKK ?? "-"}
                {keluarga.rtAsal || keluarga.rwAsal
                  ? ` (RT ${keluarga.rtAsal ?? "-"}/RW ${keluarga.rwAsal ?? "-"})`
                  : ""}
                {keluarga.kelurahanAsal ? `, Kel. ${keluarga.kelurahanAsal}` : ""}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-700">
              {STATUS_WILAYAH_LABELS[keluarga.statusWilayah]}
            </span>
            <span
              className={`rounded-full px-3 py-1 text-xs font-semibold ${
                keluarga.statusData === "LENGKAP"
                  ? "bg-emerald-50 text-emerald-800"
                  : "bg-amber-50 text-amber-800"
              }`}
            >
              {STATUS_DATA_LABELS[keluarga.statusData]}
            </span>
          </div>
        </div>

        {keluarga.catatan && (
          <p className="mt-4 rounded-xl bg-slate-50 px-3.5 py-2.5 text-sm text-slate-700">
            <span className="font-semibold">Catatan:</span> {keluarga.catatan}
          </p>
        )}
      </section>

      {/* Hunian Aktif */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Status Hunian Saat Ini
        </h2>

        {keluarga.hunianAktif ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Hunian Aktif •{" "}
                  {JENIS_DOMISILI_LABELS[keluarga.hunianAktif.jenisDomisili]}
                </p>
                {wargaOnly ? (
                  <p className="mt-1 text-base font-bold text-slate-900">
                    {keluarga.hunianAktif.rumah.alamat}
                  </p>
                ) : (
                  <Link
                    href={`/rumah/${keluarga.hunianAktif.rumah.id}`}
                    className="mt-1 inline-block text-base font-bold text-emerald-900 hover:underline"
                  >
                    {keluarga.hunianAktif.rumah.alamat}
                  </Link>
                )}
              </div>
              <p className="text-xs text-slate-600">
                Mulai {formatDateJakarta(keluarga.hunianAktif.mulai)}
              </p>
            </div>

            {canWrite && (
              <HunianMutationActions
                hunianId={keluarga.hunianAktif.id}
                rumahId={keluarga.hunianAktif.rumah.id}
                defaultDate={defaultDate}
                otherRumahOptions={otherRumahOptions}
              />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              KK ini <strong>belum tertaut ke rumah</strong>.
            </div>
            {canWrite && (
              <LinkRumahToKeluargaForm
                keluargaId={keluarga.id}
                rumahOptions={rumahOptions}
                defaultDate={defaultDate}
              />
            )}
          </div>
        )}
      </section>

      {/* Daftar Anggota Keluarga */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Anggota Keluarga ({keluarga.anggota.length} jiwa)
        </h2>

        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
              <tr>
                <th className="px-3 py-2.5">Nama</th>
                <th className="px-3 py-2.5">Hubungan</th>
                <th className="px-3 py-2.5">NIK (Tersamar)</th>
                <th className="px-3 py-2.5">L/P &amp; Tgl Lahir</th>
                <th className="px-3 py-2.5">Pekerjaan</th>
                {canWrite && <th className="px-3 py-2.5 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {keluarga.anggota.map((member) => {
                const deleteAction = deleteWargaAction.bind(
                  null,
                  keluarga.id,
                  member.id
                );
                return (
                  <tr key={member.id}>
                    <td className="px-3 py-3 font-semibold text-slate-900">
                      <div>{member.nama}</div>
                      {member.statusData === "SEBAGIAN" && (
                        <span className="text-[11px] font-medium text-amber-700">
                          Data sebagian
                        </span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-slate-700">
                      {member.hubunganKeluarga ?? "-"}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 font-mono text-xs text-slate-700">
                      {member.nikMasked}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-xs text-slate-600">
                      <div>
                        {member.jenisKelamin
                          ? JENIS_KELAMIN_LABELS[member.jenisKelamin]
                          : "-"}
                      </div>
                      <div>{formatDateJakarta(member.tanggalLahir)}</div>
                    </td>
                    <td className="px-3 py-3 text-xs text-slate-600">
                      {member.pekerjaan ?? "-"}
                    </td>
                    {canWrite && (
                      <td className="whitespace-nowrap px-3 py-3 text-right">
                        {keluarga.anggota.length > 1 ? (
                          <form action={deleteAction}>
                            <button
                              type="submit"
                              className="min-h-9 rounded-md border border-red-200 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              Hapus
                            </button>
                          </form>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {canWrite && <AddWargaForm keluargaId={keluarga.id} />}
      </section>

      {/* Riwayat Hunian */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Riwayat Hunian ({keluarga.riwayatHunian.length})
        </h2>
        {keluarga.riwayatHunian.length === 0 ? (
          <p className="text-sm text-slate-600">
            Belum ada riwayat hunian sebelumnya.
          </p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {keluarga.riwayatHunian.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
              >
                <div>
                  <span className="font-semibold text-slate-900">
                    {item.rumah.alamat}
                  </span>
                  <p className="text-xs text-slate-500">
                    {JENIS_DOMISILI_LABELS[item.jenisDomisili]}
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

      {/* Pengaturan Akun Warga & Edit KK (Pengurus) */}
      {canWrite && (
        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Akun Login Warga Terhubung ({keluarga.linkedUsers.length})
            </h2>
            {keluarga.linkedUsers.length > 0 && (
              <ul className="space-y-1.5 text-sm text-slate-700">
                {keluarga.linkedUsers.map((account) => (
                  <li
                    key={account.id}
                    className="rounded-lg bg-slate-50 px-3 py-2"
                  >
                    <strong>{account.nama}</strong> (
                    {account.email ?? account.noHp ?? "-"})
                  </li>
                ))}
              </ul>
            )}
            <LinkWargaAccountForm
              keluargaId={keluarga.id}
              wargaUsers={linkableUsers}
            />
          </div>

          <div className="border-t border-slate-200 pt-5">
            <h2 className="mb-4 text-base font-bold text-slate-900">
              Ubah Data KK
            </h2>
            <EditKeluargaForm keluarga={keluarga} />
          </div>
        </section>
      )}
    </div>
  );
}

export default function KeluargaDetailPage(props: {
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
      <KeluargaDetailContent params={props.params} />
    </Suspense>
  );
}
