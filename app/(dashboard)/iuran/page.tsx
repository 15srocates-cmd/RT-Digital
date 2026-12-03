import type { StatusTagihan } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import {
  deleteNilaiObjekAction,
  revokePengecualianAction,
} from "@/app/actions/iuran";
import {
  CreateJenisIuranForm,
  CreatePengecualianForm,
  UpsertNilaiObjekForm,
} from "@/components/iuran/jenis-iuran-forms";
import {
  CreateKasForm,
  ReverseKasInlineForm,
} from "@/components/iuran/kas-forms";
import {
  CancelTagihanInlineForm,
  PrintReceiptButton,
  PublishTagihanPreviewPanel,
  RecordPembayaranForm,
} from "@/components/iuran/tagihan-pembayaran-forms";
import { isWargaOnly, requireActiveRole } from "@/lib/auth/rbac";
import {
  canManageIuran,
  canReadIuran,
  listJenisIuranForUser,
} from "@/lib/services/iuran";
import {
  listKasTransaksiForUser,
  listPembayaranForUser,
} from "@/lib/services/kas-laporan";
import { listKeluargaForUser } from "@/lib/services/keluarga";
import { listAccessibleRtUnits } from "@/lib/services/org";
import { listActiveRumahOptionsForUser } from "@/lib/services/rumah";
import {
  listTagihanForUser,
  previewTagihanPeriode,
} from "@/lib/services/tagihan";
import {
  formatDateJakarta,
  formatRupiah,
  getCurrentPeriodJakarta,
  getTodayJakartaInputValue,
} from "@/lib/utils/format";
import {
  DASAR_PERSENTASE_LABELS,
  METODE_HITUNG_LABELS,
  METODE_PEMBAYARAN_LABELS,
  OBJEK_IURAN_LABELS,
  PERIODE_IURAN_LABELS,
  STATUS_TAGIHAN_LABELS,
} from "@/lib/validation/iuran";

export const metadata: Metadata = {
  title: "Iuran & Kas",
};

type IuranTab = "jenis" | "tagihan" | "pembayaran" | "kas";

function parseTab(raw: string | undefined): IuranTab {
  if (
    raw === "jenis" ||
    raw === "tagihan" ||
    raw === "pembayaran" ||
    raw === "kas"
  ) {
    return raw;
  }
  return "jenis";
}

function getTagihanStatusBadge(status: StatusTagihan): string {
  switch (status) {
    case "LUNAS":
      return "border-emerald-200 bg-emerald-50 text-emerald-800";
    case "SEBAGIAN":
      return "border-sky-200 bg-sky-50 text-sky-800";
    case "TERBIT":
      return "border-amber-200 bg-amber-50 text-amber-900";
    case "DRAFT":
      return "border-slate-200 bg-slate-100 text-slate-700";
    case "BATAL":
      return "border-red-200 bg-red-50 text-red-700";
  }
}

async function IuranContent({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    previewJenis?: string;
    previewPeriode?: string;
    periode?: string;
  }>;
}) {
  const user = await requireActiveRole();
  const wargaOnly = isWargaOnly(user);

  // Tampilan khusus WARGA: Tagihan Saya & Riwayat Pembayaran Saya
  if (wargaOnly) {
    const [myBills, myPayments] = await Promise.all([
      listTagihanForUser(user),
      listPembayaranForUser(user),
    ]);

    const totalSisa = myBills.reduce((s, b) => s + b.sisa, 0);

    return (
      <div className="mx-auto max-w-5xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              Tagihan &amp; Pembayaran Saya
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Rincian tagihan iuran RT dan riwayat pembayaran untuk keluarga
              Anda.
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-right">
            <p className="text-xs font-medium text-amber-800">
              Total Sisa Belum Dibayar
            </p>
            <p className="text-xl font-bold text-amber-950">
              {formatRupiah(totalSisa)}
            </p>
          </div>
        </div>

        {!user.keluargaId ? (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 shadow-sm">
            Akun Anda belum ditautkan ke data Kartu Keluarga (KK) oleh pengurus
            RT. Setelah ditautkan, tagihan iuran keluarga Anda akan tampil di
            sini.
          </div>
        ) : (
          <>
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Daftar Tagihan ({myBills.length})
              </h2>
              {myBills.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Belum ada tagihan iuran yang diterbitkan untuk keluarga Anda.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-3 py-2.5">Periode</th>
                        <th className="px-3 py-2.5">Jenis Iuran</th>
                        <th className="px-3 py-2.5 text-right">Nominal</th>
                        <th className="px-3 py-2.5 text-right">Sisa</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {myBills.map((b) => (
                        <tr key={b.id}>
                          <td className="px-3 py-3 font-medium text-slate-900">
                            {b.periode}
                          </td>
                          <td className="px-3 py-3 text-slate-800">
                            {b.jenisIuran.nama}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold">
                            {formatRupiah(b.nominal)}
                          </td>
                          <td className="px-3 py-3 text-right font-semibold text-amber-900">
                            {formatRupiah(b.sisa)}
                          </td>
                          <td className="px-3 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getTagihanStatusBadge(
                                b.status
                              )}`}
                            >
                              {STATUS_TAGIHAN_LABELS[b.status]}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">
                Riwayat Pembayaran ({myPayments.length})
              </h2>
              {myPayments.length === 0 ? (
                <p className="text-sm text-slate-600">
                  Belum ada riwayat pembayaran tercatat.
                </p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {myPayments.map((p) => (
                    <li
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {formatRupiah(p.total)} (
                          {METODE_PEMBAYARAN_LABELS[p.metode]})
                        </p>
                        <p className="text-xs text-slate-500">
                          {formatDateJakarta(p.tanggal)} • Diterima oleh{" "}
                          {p.diterimaOleh?.nama ?? "Bendahara RT"}
                        </p>
                      </div>
                      <PrintReceiptButton
                        pembayaran={{
                          id: p.id,
                          tanggalText: formatDateJakarta(p.tanggal),
                          pembayarLabel:
                            p.keluarga?.namaKepalaKeluarga ??
                            p.rumah?.alamat ??
                            user.nama,
                          total: p.total,
                          metode: METODE_PEMBAYARAN_LABELS[p.metode],
                          penerima: p.diterimaOleh?.nama ?? "Bendahara RT",
                          alokasi: p.alokasi.map((a) => ({
                            label: `${a.tagihan.jenisIuran.nama} (${a.tagihan.periode})`,
                            nominal: a.nominal,
                          })),
                        }}
                      />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    );
  }

  if (!canReadIuran(user)) {
    redirect("/akses-ditolak");
  }

  const params = await searchParams;
  const activeTab = parseTab(params.tab);
  const canWrite = canManageIuran(user);
  const defaultDate = getTodayJakartaInputValue();
  const currentPeriod = getCurrentPeriodJakarta();

  const [rtOptions, jenisList, rumahList, kkList] = await Promise.all([
    listAccessibleRtUnits(user),
    listJenisIuranForUser(user),
    listActiveRumahOptionsForUser(user),
    listKeluargaForUser(user),
  ]);

  const objekOptions = {
    rumah: rumahList.map((r) => ({ id: r.id, label: r.alamat })),
    keluarga: kkList.map((k) => ({
      id: k.id,
      label: `${k.namaKepalaKeluarga} (${k.noKKMasked})`,
    })),
  };

  const simpleJenis = jenisList.map((j) => ({
    id: j.id,
    nama: j.nama,
    objek: j.objek,
  }));

  // Muat data sesuai tab aktif
  const previewJenisId = params.previewJenis ?? "";
  const previewPeriode = params.previewPeriode ?? currentPeriod;

  const [previewResult, tagihanList, pembayaranList, kasData] =
    await Promise.all([
      activeTab === "tagihan" && previewJenisId && previewPeriode
        ? previewTagihanPeriode(user, {
            jenisIuranId: previewJenisId,
            periode: previewPeriode,
          }).catch(() => null)
        : Promise.resolve(null),
      activeTab === "tagihan" || activeTab === "pembayaran"
        ? listTagihanForUser(user, { periode: params.periode || undefined })
        : Promise.resolve([]),
      activeTab === "pembayaran"
        ? listPembayaranForUser(user)
        : Promise.resolve([]),
      activeTab === "kas"
        ? listKasTransaksiForUser(user)
        : Promise.resolve(null),
    ]);

  const tabs: Array<{ key: IuranTab; label: string }> = [
    { key: "jenis", label: "Jenis Iuran" },
    { key: "tagihan", label: "Tagihan" },
    { key: "pembayaran", label: "Pembayaran" },
    { key: "kas", label: "Kas RT" },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Iuran &amp; Kas RT
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pengelolaan aturan iuran configurable per RT, penerbitan tagihan,
            pencatatan pembayaran, dan buku kas RT.
          </p>
        </div>

        <Link
          href="/laporan"
          className="inline-flex min-h-11 items-center justify-center rounded-lg border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100"
        >
          Buka Laporan &amp; Kontribusi RW →
        </Link>
      </div>

      {/* Subnavigasi Tab */}
      <nav
        aria-label="Submenu iuran"
        className="flex flex-wrap gap-2 border-b border-slate-200 pb-3"
      >
        {tabs.map((t) => (
          <Link
            key={t.key}
            href={`/iuran?tab=${t.key}`}
            className={`inline-flex min-h-11 items-center rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
              activeTab === t.key
                ? "bg-emerald-700 text-white"
                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      {/* TAB 1: JENIS IURAN */}
      {activeTab === "jenis" && (
        <div className="space-y-6">
          {canWrite && (
            <CreateJenisIuranForm
              rtOptions={rtOptions}
              existingJenis={simpleJenis}
              defaultDate={defaultDate}
            />
          )}

          {canWrite && (
            <div className="grid gap-4 lg:grid-cols-2">
              <UpsertNilaiObjekForm
                jenisList={simpleJenis}
                objekOptions={objekOptions}
              />
              <CreatePengecualianForm
                jenisList={simpleJenis}
                objekOptions={objekOptions}
                defaultDate={defaultDate}
              />
            </div>
          )}

          <section className="space-y-4">
            <h2 className="text-base font-bold text-slate-900">
              Daftar Jenis Iuran ({jenisList.length})
            </h2>

            {jenisList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                Belum ada jenis iuran. Buat jenis iuran terlebih dahulu, lalu
                terbitkan tagihan periode.
              </div>
            ) : (
              <div className="space-y-4">
                {jenisList.map((jenis) => (
                  <article
                    key={jenis.id}
                    className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-slate-900">
                          {jenis.nama}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-600">
                          {jenis.orgUnit.nama} •{" "}
                          {OBJEK_IURAN_LABELS[jenis.objek]} •{" "}
                          {METODE_HITUNG_LABELS[jenis.metodeHitung]} •{" "}
                          {PERIODE_IURAN_LABELS[jenis.periode]}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-base font-bold text-emerald-800">
                          {jenis.metodeHitung === "PERSENTASE"
                            ? `${jenis.persentase?.toString() ?? "0"}% (${
                                jenis.dasarPersentase
                                  ? DASAR_PERSENTASE_LABELS[jenis.dasarPersentase]
                                  : "-"
                              })`
                            : jenis.nominalDefault !== null
                              ? formatRupiah(jenis.nominalDefault)
                              : "Manual / Sukarela"}
                        </p>
                        <p className="text-xs text-slate-500">
                          Mulai {formatDateJakarta(jenis.aktifDari)}
                          {jenis.aktifSampai
                            ? ` s.d. ${formatDateJakarta(jenis.aktifSampai)}`
                            : ""}
                        </p>
                      </div>
                    </div>

                    {jenis._count.tagihan > 0 && (
                      <p className="rounded-lg bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                        Sudah memiliki {jenis._count.tagihan} tagihan terbit
                        (perubahan tarif sebaiknya dibuat sebagai aturan versi
                        baru agar laporan lama tetap utuh).
                      </p>
                    )}

                    {/* Daftar Override */}
                    {jenis.nilaiObjek.length > 0 && (
                      <div className="rounded-xl bg-slate-50 p-3 text-xs">
                        <p className="font-semibold text-slate-700">
                          Nominal Khusus ({jenis.nilaiObjek.length}):
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {jenis.nilaiObjek.map((ov) => (
                            <li
                              key={ov.id}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>
                                {ov.rumah?.alamat ??
                                  ov.keluarga?.namaKepalaKeluarga ??
                                  "Objek"}{" "}
                                → <strong>{formatRupiah(ov.nominal)}</strong>
                              </span>
                              {canWrite && (
                                <form
                                  action={deleteNilaiObjekAction.bind(
                                    null,
                                    ov.id
                                  )}
                                >
                                  <button
                                    type="submit"
                                    className="text-red-700 hover:underline"
                                  >
                                    Hapus
                                  </button>
                                </form>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {/* Daftar Pengecualian */}
                    {jenis.pengecualian.length > 0 && (
                      <div className="rounded-xl bg-sky-50/70 p-3 text-xs text-sky-950">
                        <p className="font-semibold">
                          Pengecualian / BEBAS ({jenis.pengecualian.length}):
                        </p>
                        <ul className="mt-1.5 space-y-1">
                          {jenis.pengecualian.map((ex) => (
                            <li
                              key={ex.id}
                              className="flex flex-wrap items-center justify-between gap-2"
                            >
                              <span>
                                <strong>
                                  {ex.rumah?.alamat ??
                                    ex.keluarga?.namaKepalaKeluarga ??
                                    "Objek"}
                                </strong>{" "}
                                — {ex.alasan} ({formatDateJakarta(ex.mulai)}
                                {ex.selesai
                                  ? ` s.d. ${formatDateJakarta(ex.selesai)}`
                                  : " — aktif"}
                                )
                              </span>
                              {canWrite && !ex.selesai && (
                                <form
                                  action={revokePengecualianAction.bind(
                                    null,
                                    ex.id
                                  )}
                                >
                                  <button
                                    type="submit"
                                    className="font-semibold text-red-700 hover:underline"
                                  >
                                    Cabut
                                  </button>
                                </form>
                              )}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 2: TAGIHAN & PRATINJAU */}
      {activeTab === "tagihan" && (
        <div className="space-y-6">
          <form
            method="get"
            className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:grid-cols-4"
          >
            <input type="hidden" name="tab" value="tagihan" />
            <div className="sm:col-span-2">
              <label
                htmlFor="prev-jenis"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Pilih Jenis Iuran
              </label>
              <select
                id="prev-jenis"
                name="previewJenis"
                defaultValue={previewJenisId}
                required
                className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              >
                <option value="">-- Pilih Jenis Iuran --</option>
                {jenisList.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.nama} ({OBJEK_IURAN_LABELS[j.objek]})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="prev-periode"
                className="mb-1 block text-xs font-medium text-slate-700"
              >
                Periode (YYYY-MM)
              </label>
              <input
                id="prev-periode"
                name="previewPeriode"
                type="text"
                required
                defaultValue={previewPeriode}
                placeholder="2026-12"
                className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
              />
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                className="min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Lihat Pratinjau
              </button>
            </div>
          </form>

          {previewResult && (
            <PublishTagihanPreviewPanel
              jenisIuranId={previewResult.jenis.id}
              jenisNama={previewResult.jenis.nama}
              metodeHitung={previewResult.jenis.metodeHitung}
              periode={previewResult.periode}
              itemsToBill={previewResult.itemsToBill}
              exemptedItems={previewResult.exemptedItems}
              note={previewResult.note}
              canWrite={canWrite}
            />
          )}

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Daftar Tagihan Terbit ({tagihanList.length})
            </h2>

            {tagihanList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                Belum ada tagihan. Pilih jenis iuran &amp; periode di atas untuk
                pratinjau dan menerbitkan tagihan.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Periode &amp; Jenis</th>
                        <th className="px-4 py-3">Objek</th>
                        <th className="px-4 py-3 text-right">Nominal</th>
                        <th className="px-4 py-3 text-right">Terbayar</th>
                        <th className="px-4 py-3 text-right">Sisa</th>
                        <th className="px-4 py-3">Status</th>
                        {canWrite && (
                          <th className="px-4 py-3 text-right">Aksi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {tagihanList.map((t) => (
                        <tr key={t.id}>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {t.jenisIuran.nama}
                            </p>
                            <p className="text-xs text-slate-500">
                              {t.periode}
                              {t.jatuhTempo
                                ? ` • JT ${formatDateJakarta(t.jatuhTempo)}`
                                : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-slate-800">
                            {t.objekLabel}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold">
                            {formatRupiah(t.nominal)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right text-emerald-700">
                            {formatRupiah(t.terbayar)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-amber-900">
                            {formatRupiah(t.sisa)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${getTagihanStatusBadge(
                                t.status
                              )}`}
                            >
                              {STATUS_TAGIHAN_LABELS[t.status]}
                            </span>
                          </td>
                          {canWrite && (
                            <td className="px-4 py-3 text-right">
                              {t.status === "TERBIT" && t.terbayar === 0 ? (
                                <CancelTagihanInlineForm tagihanId={t.id} />
                              ) : (
                                <span className="text-xs text-slate-400">
                                  —
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: PEMBAYARAN */}
      {activeTab === "pembayaran" && (
        <div className="space-y-6">
          {canWrite && (
            <RecordPembayaranForm
              objekOptions={objekOptions}
              openBills={tagihanList
                .filter((b) => b.sisa > 0 && b.status !== "BATAL")
                .map((b) => ({
                  id: b.id,
                  periode: b.periode,
                  jenisNama: b.jenisIuran.nama,
                  rumahId: b.rumah?.id ?? null,
                  keluargaId: b.keluarga?.id ?? null,
                  nominal: b.nominal,
                  sisa: b.sisa,
                }))}
              defaultDate={defaultDate}
            />
          )}

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Riwayat Pembayaran ({pembayaranList.length})
            </h2>
            {pembayaranList.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                Catat pembayaran pertama untuk melihat riwayat dan laporan kas.
              </div>
            ) : (
              <div className="space-y-3">
                {pembayaranList.map((p) => {
                  const pembayarLabel =
                    p.keluarga?.namaKepalaKeluarga ??
                    p.rumah?.alamat ??
                    "Warga";
                  return (
                    <article
                      key={p.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <p className="text-base font-bold text-slate-900">
                          {pembayarLabel} —{" "}
                          <span className="text-emerald-800">
                            {formatRupiah(p.total)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {formatDateJakarta(p.tanggal)} •{" "}
                          {METODE_PEMBAYARAN_LABELS[p.metode]} • Diterima oleh{" "}
                          {p.diterimaOleh?.nama ?? "Bendahara"}
                        </p>
                        {p.alokasi.length > 0 && (
                          <p className="mt-1 text-xs text-slate-700">
                            Alokasi:{" "}
                            {p.alokasi
                              .map(
                                (a) =>
                                  `${a.tagihan.jenisIuran.nama} ${a.tagihan.periode} (${formatRupiah(a.nominal)})`
                              )
                              .join(", ")}
                          </p>
                        )}
                      </div>

                      <PrintReceiptButton
                        pembayaran={{
                          id: p.id,
                          tanggalText: formatDateJakarta(p.tanggal),
                          pembayarLabel,
                          total: p.total,
                          metode: METODE_PEMBAYARAN_LABELS[p.metode],
                          penerima: p.diterimaOleh?.nama ?? "Bendahara RT",
                          alokasi: p.alokasi.map((a) => ({
                            label: `${a.tagihan.jenisIuran.nama} (${a.tagihan.periode})`,
                            nominal: a.nominal,
                          })),
                        }}
                      />
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 4: KAS RT */}
      {activeTab === "kas" && kasData && (
        <div className="space-y-6">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4">
              <p className="text-xs font-medium text-emerald-800">
                Total Kas Masuk
              </p>
              <p className="mt-1 text-xl font-bold text-emerald-950">
                {formatRupiah(kasData.totalMasuk)}
              </p>
            </div>
            <div className="rounded-2xl border border-red-200 bg-red-50 p-4">
              <p className="text-xs font-medium text-red-800">
                Total Kas Keluar
              </p>
              <p className="mt-1 text-xl font-bold text-red-950">
                {formatRupiah(kasData.totalKeluar)}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <p className="text-xs font-medium text-slate-500">
                Saldo Kas Berjalan
              </p>
              <p className="mt-1 text-xl font-bold text-slate-900">
                {formatRupiah(kasData.saldo)}
              </p>
            </div>
          </div>

          {canWrite && (
            <CreateKasForm rtOptions={rtOptions} defaultDate={defaultDate} />
          )}

          <section className="space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Buku Jurnal Kas ({kasData.rows.length})
            </h2>
            {kasData.rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
                Belum ada transaksi kas tercatat.
              </div>
            ) : (
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                <div className="overflow-x-auto">
                  <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                    <thead className="bg-slate-50 text-xs font-semibold text-slate-600">
                      <tr>
                        <th className="px-4 py-3">Tanggal</th>
                        <th className="px-4 py-3">Kategori &amp; Deskripsi</th>
                        <th className="px-4 py-3 text-right">Nominal</th>
                        {canWrite && (
                          <th className="px-4 py-3 text-right">Koreksi</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {kasData.rows.map((row) => (
                        <tr key={row.id}>
                          <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                            {formatDateJakarta(row.tanggal)}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-semibold text-slate-900">
                              {row.kategori}
                            </p>
                            <p className="text-xs text-slate-600">
                              {row.deskripsi}
                            </p>
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3 text-right font-bold ${
                              row.jenis === "MASUK"
                                ? "text-emerald-700"
                                : "text-red-700"
                            }`}
                          >
                            {row.jenis === "MASUK" ? "+" : "-"}
                            {formatRupiah(row.nominal)}
                          </td>
                          {canWrite && (
                            <td className="px-4 py-3 text-right">
                              {row.referensi?.startsWith("REVERSAL:") ? (
                                <span className="text-xs text-slate-400">
                                  Pembalik
                                </span>
                              ) : (
                                <ReverseKasInlineForm kasId={row.id} />
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}

export default function IuranPage(props: {
  searchParams: Promise<{
    tab?: string;
    previewJenis?: string;
    previewPeriode?: string;
    periode?: string;
  }>;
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
      <IuranContent searchParams={props.searchParams} />
    </Suspense>
  );
}
