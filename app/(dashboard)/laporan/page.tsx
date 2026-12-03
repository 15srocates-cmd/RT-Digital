import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { saveSetoranRwAction } from "@/app/actions/kas";
import { CreateKontribusiRwForm } from "@/components/iuran/kas-forms";
import { requireActiveRole } from "@/lib/auth/rbac";
import {
  canManageIuran,
  canReadIuran,
  listJenisIuranForUser,
} from "@/lib/services/iuran";
import { getLaporanKeuanganForUser } from "@/lib/services/kas-laporan";
import { listAccessibleRtUnits } from "@/lib/services/org";
import {
  formatDateJakarta,
  formatRupiah,
  getCurrentPeriodJakarta,
  getTodayJakartaInputValue,
} from "@/lib/utils/format";
import {
  DASAR_PERSENTASE_LABELS,
  METODE_KONTRIBUSI_LABELS,
  STATUS_SETORAN_LABELS,
  STATUS_TAGIHAN_LABELS,
} from "@/lib/validation/iuran";

export const metadata: Metadata = {
  title: "Laporan Keuangan & Kontribusi RW",
};

async function LaporanContent({
  searchParams,
}: {
  searchParams: Promise<{ periode?: string }>;
}) {
  const user = await requireActiveRole();
  if (!canReadIuran(user)) {
    redirect("/akses-ditolak");
  }

  const params = await searchParams;
  const currentPeriod = getCurrentPeriodJakarta();
  const periode =
    params.periode !== undefined ? params.periode.trim() : currentPeriod;
  const canWrite = canManageIuran(user);

  const [laporan, rtOptions, jenisList] = await Promise.all([
    getLaporanKeuanganForUser(user, { periode }),
    listAccessibleRtUnits(user),
    listJenisIuranForUser(user),
  ]);

  const defaultDate = getTodayJakartaInputValue();
  const setoranPeriode = periode || currentPeriod;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Keuangan RT
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan penerimaan iuran, tunggakan, pengecualian (BEBAS), saldo
            kas, serta perhitungan kontribusi ke RW.
          </p>
        </div>

        <Link
          href="/iuran"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          ← Kelola Iuran &amp; Kas
        </Link>
      </div>

      {/* Filter Periode */}
      <form
        method="get"
        className="flex flex-wrap items-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
      >
        <div className="space-y-1">
          <label
            htmlFor="lap-periode"
            className="block text-xs font-medium text-slate-700"
          >
            Periode (contoh: 2026-12, atau kosongkan untuk semua periode)
          </label>
          <input
            id="lap-periode"
            name="periode"
            type="text"
            defaultValue={periode}
            placeholder="YYYY-MM"
            className="block min-h-11 w-56 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
          />
        </div>
        <button
          type="submit"
          className="min-h-11 rounded-lg bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Tampilkan
        </button>
        {periode && (
          <Link
            href="/laporan?periode="
            className="inline-flex min-h-11 items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            Semua Periode
          </Link>
        )}
      </form>

      {/* Kartu Ringkasan */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Tagihan Diterbitkan
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatRupiah(laporan.ringkasanTagihan.totalTagihan)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Periode: {periode || "Semua"}
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
          <p className="text-xs font-medium text-emerald-800">
            Iuran Terbayar
          </p>
          <p className="mt-1 text-xl font-bold text-emerald-950">
            {formatRupiah(laporan.ringkasanTagihan.totalTerbayar)}
          </p>
          <p className="mt-0.5 text-xs text-emerald-800">
            Kas iuran masuk: {formatRupiah(laporan.ringkasanKas.totalKasIuran)}
          </p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
          <p className="text-xs font-medium text-amber-800">
            Tunggakan (Non-BEBAS)
          </p>
          <p className="mt-1 text-xl font-bold text-amber-950">
            {formatRupiah(laporan.ringkasanTagihan.totalTunggakan)}
          </p>
          <p className="mt-0.5 text-xs text-amber-800">
            {laporan.daftarTunggakan.length} tagihan belum lunas •{" "}
            {laporan.ringkasanTagihan.jumlahPengecualian} dibebaskan
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Saldo Kas Berjalan
          </p>
          <p className="mt-1 text-xl font-bold text-slate-900">
            {formatRupiah(laporan.ringkasanKas.saldo)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            Masuk {formatRupiah(laporan.ringkasanKas.totalMasuk)} • Keluar{" "}
            {formatRupiah(laporan.ringkasanKas.totalKeluar)}
          </p>
        </div>
      </div>

      {/* 1. Penerimaan per Jenis Iuran */}
      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-base font-bold text-slate-900">
          Penerimaan per Jenis Iuran
        </h2>
        {laporan.penerimaanPerJenis.length === 0 ? (
          <p className="text-sm text-slate-600">Belum ada jenis iuran.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-3 py-2.5">Jenis Iuran</th>
                  <th className="px-3 py-2.5 text-center">Lunas / Total</th>
                  <th className="px-3 py-2.5 text-right">Ditetapkan</th>
                  <th className="px-3 py-2.5 text-right">Terbayar</th>
                  <th className="px-3 py-2.5 text-right">Tunggakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {laporan.penerimaanPerJenis.map((row) => (
                  <tr key={row.jenisIuranId}>
                    <td className="px-3 py-3 font-semibold text-slate-900">
                      {row.nama}
                    </td>
                    <td className="px-3 py-3 text-center text-xs text-slate-600">
                      {row.jumlahLunas} / {row.jumlahTagihan}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right">
                      {formatRupiah(row.totalTagihan)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-emerald-700">
                      {formatRupiah(row.totalTerbayar)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-right font-semibold text-amber-900">
                      {formatRupiah(row.totalTunggakan)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* 2. Daftar Tunggakan & 3. Daftar Pengecualian (BEBAS) */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">
            Daftar Tunggakan ({laporan.daftarTunggakan.length})
          </h2>
          {laporan.daftarTunggakan.length === 0 ? (
            <p className="text-sm text-emerald-700">
              Tidak ada tunggakan pada periode ini.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {laporan.daftarTunggakan.map((item) => (
                <li
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {item.objekLabel}
                    </p>
                    <p className="text-xs text-slate-500">
                      {item.jenisNama} ({item.periode}) •{" "}
                      {STATUS_TAGIHAN_LABELS[item.status]}
                    </p>
                  </div>
                  <span className="font-bold text-amber-900">
                    {formatRupiah(item.sisa)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="space-y-3 rounded-2xl border border-sky-200 bg-sky-50/40 p-5 shadow-sm">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Daftar Pengecualian / BEBAS ({laporan.daftarPengecualian.length})
            </h2>
            <p className="text-xs text-slate-600">
              Objek di bawah ini dibebaskan dari iuran dan tidak dihitung
              sebagai tunggakan.
            </p>
          </div>

          {laporan.daftarPengecualian.length === 0 ? (
            <p className="text-sm text-slate-600">
              Tidak ada pengecualian aktif pada periode ini.
            </p>
          ) : (
            <ul className="divide-y divide-sky-200/70 text-sm">
              {laporan.daftarPengecualian.map((ex) => (
                <li key={ex.id} className="py-2.5 first:pt-0 last:pb-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold text-slate-900">
                      {ex.rumah?.alamat ??
                        ex.keluarga?.namaKepalaKeluarga ??
                        "Objek"}
                    </p>
                    <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-[11px] font-semibold text-sky-900">
                      BEBAS
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-slate-700">
                    {ex.jenisIuran.nama} — {ex.alasan}
                  </p>
                  <p className="text-[11px] text-slate-500">
                    Berlaku {formatDateJakarta(ex.mulai)}
                    {ex.selesai ? ` s.d. ${formatDateJakarta(ex.selesai)}` : ""}
                    {ex.disetujuiOleh
                      ? ` • Disetujui ${ex.disetujuiOleh.nama}`
                      : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* 4. Kontribusi RT ke RW */}
      <section className="space-y-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Kontribusi RT ke RW Induk (Periode {setoranPeriode})
          </h2>
          <p className="mt-0.5 text-xs text-slate-600">
            Perhitungan otomatis sesuai kesepakatan RT ke RW (nominal tetap atau
            persentase berdasarkan dasar yang dipilih).
          </p>
        </div>

        {laporan.kontribusiRw.length > 0 && (
          <div className="space-y-3">
            {laporan.kontribusiRw.map((item) => (
              <article
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <p className="text-sm font-bold text-slate-900">
                    {item.dariNama} → {item.keNama} ({item.jenisNama})
                  </p>
                  <p className="mt-0.5 text-xs text-slate-600">
                    {METODE_KONTRIBUSI_LABELS[item.metode]}:{" "}
                    {item.metode === "PERSENTASE"
                      ? `${item.nilai}% dari ${
                          item.dasarPersentase
                            ? DASAR_PERSENTASE_LABELS[item.dasarPersentase]
                            : "-"
                        } (dasar ${formatRupiah(item.dasarNominal)})`
                      : formatRupiah(item.nilai)}
                  </p>
                  <p className="mt-1 text-base font-bold text-emerald-800">
                    Setoran Periode {setoranPeriode}:{" "}
                    {formatRupiah(item.estimasiKontribusi)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {item.setoran && (
                    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-800">
                      Status: {STATUS_SETORAN_LABELS[item.setoran.status]}
                    </span>
                  )}

                  {canWrite && (
                    <>
                      <form
                        action={saveSetoranRwAction.bind(
                          null,
                          item.id,
                          setoranPeriode,
                          "DIKIRIM"
                        )}
                      >
                        <button
                          type="submit"
                          className="min-h-10 rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
                        >
                          Catat Setoran Dikirim
                        </button>
                      </form>
                      <form
                        action={saveSetoranRwAction.bind(
                          null,
                          item.id,
                          setoranPeriode,
                          "TERVERIFIKASI"
                        )}
                      >
                        <button
                          type="submit"
                          className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          Tandai Terverifikasi
                        </button>
                      </form>
                    </>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {canWrite && (
          <CreateKontribusiRwForm
            rtOptions={rtOptions}
            jenisList={jenisList.map((j) => ({
              id: j.id,
              nama: j.nama,
              objek: j.objek,
            }))}
            defaultDate={defaultDate}
          />
        )}
      </section>
    </div>
  );
}

export default function LaporanPage(props: {
  searchParams: Promise<{ periode?: string }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl space-y-4">
          <div className="h-16 animate-pulse rounded-xl bg-white" />
          <div className="h-72 animate-pulse rounded-2xl bg-white" />
        </div>
      }
    >
      <LaporanContent searchParams={props.searchParams} />
    </Suspense>
  );
}
