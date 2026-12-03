"use client";

import type { JenisDomisili, StatusImport } from "@prisma/client";
import Link from "next/link";
import { useActionState, useState } from "react";
import {
  cancelImportBatchAction,
  commitImportBatchAction,
  type ImportActionState,
} from "@/app/actions/impor";
import type { RumahPickerOption } from "@/components/kk/kk-detail-forms";
import type { StagedPreviewGroup } from "@/lib/services/import-kk";
import type { DetectedColumnMapping } from "@/lib/services/import-kk-parser";
import { STATUS_WILAYAH_LABELS } from "@/lib/validation/keluarga";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";

interface PlacementDraft {
  rumahId: string;
  jenisDomisili: JenisDomisili;
  mulai: string;
}

const initialState: ImportActionState = {};

export function ImportPreviewClient({
  batchId,
  batchStatus,
  groups,
  columnMappings,
  rumahOptions,
  defaultDate,
  errorGroupCount,
  validGroupCount,
}: {
  batchId: string;
  batchStatus: StatusImport;
  groups: StagedPreviewGroup[];
  columnMappings: DetectedColumnMapping[];
  rumahOptions: RumahPickerOption[];
  defaultDate: string;
  errorGroupCount: number;
  validGroupCount: number;
}) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [showMapping, setShowMapping] = useState(false);
  const [skipInvalidRows, setSkipInvalidRows] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [placements, setPlacements] = useState<Record<string, PlacementDraft>>(
    {}
  );

  const boundCommit = commitImportBatchAction.bind(null, batchId);
  const [commitState, commitAction, commitPending] = useActionState(
    boundCommit,
    initialState
  );

  const boundCancel = cancelImportBatchAction.bind(null, batchId);
  const [cancelState, cancelAction, cancelPending] = useActionState(
    boundCancel,
    initialState
  );

  const isActionable =
    batchStatus === "DRAFT" ||
    batchStatus === "VALIDASI" ||
    batchStatus === "SIAP_KOMIT";

  const activePlacements = Object.fromEntries(
    Object.entries(placements).filter(([, value]) => value.rumahId.length > 0)
  );

  function updatePlacement(
    rowId: string,
    patch: Partial<PlacementDraft>
  ) {
    setPlacements((prev) => {
      const current = prev[rowId] ?? {
        rumahId: "",
        jenisDomisili: "TETAP" as JenisDomisili,
        mulai: defaultDate,
      };
      return {
        ...prev,
        [rowId]: { ...current, ...patch },
      };
    });
  }

  function toggleExpand(rowId: string) {
    setExpandedIds((prev) => ({ ...prev, [rowId]: !prev[rowId] }));
  }

  const canCommit =
    isActionable &&
    validGroupCount > 0 &&
    (errorGroupCount === 0 || skipInvalidRows);

  return (
    <div className="space-y-6">
      {/* Hasil Komit / Batal */}
      {commitState.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {commitState.error}
        </div>
      )}
      {commitState.success && (
        <div
          role="status"
          className="space-y-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-950"
        >
          <p className="font-semibold">{commitState.success}</p>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/kk"
              className="inline-flex min-h-10 items-center rounded-lg bg-emerald-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800"
            >
              Lihat Daftar KK
            </Link>
            <Link
              href="/kk/belum-tertaut"
              className="inline-flex min-h-10 items-center rounded-lg border border-emerald-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Buka Antrean Belum Tertaut
            </Link>
          </div>
        </div>
      )}
      {cancelState.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {cancelState.error}
        </div>
      )}
      {cancelState.success && (
        <div
          role="status"
          className="rounded-xl border border-slate-200 bg-slate-100 px-4 py-3 text-sm text-slate-800"
        >
          {cancelState.success}
        </div>
      )}

      {/* Mapping Kolom Terdeteksi */}
      {columnMappings.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <button
            type="button"
            onClick={() => setShowMapping((prev) => !prev)}
            className="flex min-h-10 w-full items-center justify-between text-left text-sm font-semibold text-slate-800"
          >
            <span>
              Pemetaan Kolom Terdeteksi ({columnMappings.length} kolom)
            </span>
            <span className="text-xs text-emerald-700">
              {showMapping ? "Sembunyikan" : "Tampilkan"}
            </span>
          </button>

          {showMapping && (
            <div className="mt-3 grid gap-2 border-t border-slate-100 pt-3 sm:grid-cols-2 lg:grid-cols-3">
              {columnMappings.map((col) => (
                <div
                  key={`${col.field}-${col.columnIndex}`}
                  className="rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <p className="font-semibold text-slate-900">{col.label}</p>
                  <p className="text-slate-600">
                    Header Excel: &ldquo;{col.headerText}&rdquo; (Kolom{" "}
                    {col.columnIndex})
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Pratinjau per KK */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Pratinjau Data per KK ({groups.length} grup)
          </h2>
          <p className="text-xs text-slate-500">
            NIK disamarkan otomatis untuk privasi. Penautan rumah bersifat
            opsional.
          </p>
        </div>

        <div className="space-y-4">
          {groups.map((group) => {
            const hasErrors = group.errors.length > 0;
            const hasWarnings = group.warnings.length > 0;
            const isExpanded = Boolean(expandedIds[group.rowId]);
            const draft = placements[group.rowId] ?? {
              rumahId: "",
              jenisDomisili: "TETAP" as JenisDomisili,
              mulai: defaultDate,
            };

            return (
              <article
                key={group.rowId}
                className={`rounded-2xl border bg-white p-5 shadow-sm ${
                  hasErrors
                    ? "border-red-300"
                    : group.sourceType === "VERIFIKASI"
                      ? "border-sky-200"
                      : "border-slate-200"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-slate-500">
                        {group.sheetName} • Baris {group.nomorBarisMulai}
                      </span>
                      {group.rowStatus === "DIKOMIT" ? (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          ✓ Dikomit
                        </span>
                      ) : hasErrors ? (
                        <span className="rounded-full border border-red-200 bg-red-50 px-2.5 py-0.5 text-xs font-semibold text-red-800">
                          ✕ Error ({group.errors.length})
                        </span>
                      ) : group.sourceType === "VERIFIKASI" ? (
                        <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-800">
                          ◎ Luar Wilayah (Verifikasi)
                        </span>
                      ) : hasWarnings ? (
                        <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-900">
                          ▲ Valid dengan Peringatan
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                          ● Valid
                        </span>
                      )}
                    </div>

                    <h3 className="mt-1.5 text-base font-bold text-slate-900">
                      {group.namaKepalaKeluarga}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-600">
                      No. KK:{" "}
                      <span className="font-mono">{group.noKKMasked}</span>
                      {group.sourceType === "KK" && (
                        <>
                          {" "}
                          • {group.jumlahAnggota} jiwa
                          {group.jumlahTanpaNik > 0
                            ? ` (${group.jumlahTanpaNik} tanpa NIK)`
                            : " (NIK lengkap)"}
                        </>
                      )}
                      {group.rtAsal || group.rwAsal
                        ? ` • Asal RT ${group.rtAsal ?? "-"}/RW ${group.rwAsal ?? "-"}`
                        : ""}{" "}
                      • {STATUS_WILAYAH_LABELS[group.statusWilayah]}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {group.targetId && (
                      <Link
                        href={`/kk/${group.targetId}`}
                        className="inline-flex min-h-9 items-center rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                      >
                        Buka Detail KK
                      </Link>
                    )}
                    {group.anggota.length > 0 && (
                      <button
                        type="button"
                        onClick={() => toggleExpand(group.rowId)}
                        className="min-h-9 rounded-lg border border-slate-300 bg-white px-3 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        {isExpanded
                          ? "Tutup Anggota"
                          : `Lihat ${group.anggota.length} Anggota`}
                      </button>
                    )}
                  </div>
                </div>

                {/* Error & Peringatan */}
                {hasErrors && (
                  <ul className="mt-3 list-disc space-y-1 rounded-xl border border-red-200 bg-red-50 px-6 py-2.5 text-xs text-red-800">
                    {group.errors.map((err, idx) => (
                      <li key={idx}>{err}</li>
                    ))}
                  </ul>
                )}
                {!hasErrors && hasWarnings && (
                  <ul className="mt-3 list-disc space-y-1 rounded-xl border border-amber-200 bg-amber-50/70 px-6 py-2.5 text-xs text-amber-900">
                    {group.warnings.map((warn, idx) => (
                      <li key={idx}>{warn}</li>
                    ))}
                  </ul>
                )}

                {/* Daftar Anggota (NIK Tersamar) */}
                {isExpanded && group.anggota.length > 0 && (
                  <div className="mt-3 overflow-x-auto rounded-xl border border-slate-200">
                    <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                      <thead className="bg-slate-50 font-semibold text-slate-600">
                        <tr>
                          <th className="px-3 py-2">Baris</th>
                          <th className="px-3 py-2">Nama</th>
                          <th className="px-3 py-2">Hubungan</th>
                          <th className="px-3 py-2">NIK (Tersamar)</th>
                          <th className="px-3 py-2">L/P</th>
                          <th className="px-3 py-2">Tgl Lahir</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {group.anggota.map((member) => (
                          <tr key={`${group.rowId}-${member.nomorBaris}`}>
                            <td className="px-3 py-2 text-slate-500">
                              {member.nomorBaris}
                            </td>
                            <td className="px-3 py-2 font-medium text-slate-900">
                              {member.nama}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {member.hubunganKeluarga ?? "-"}
                            </td>
                            <td className="px-3 py-2 font-mono text-slate-700">
                              {member.nikMasked}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {member.jenisKelamin ?? "-"}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {member.tanggalLahir ?? "-"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Penautan Rumah Opsional saat Impor (khusus KK valid) */}
                {isActionable &&
                  !hasErrors &&
                  group.sourceType === "KK" &&
                  rumahOptions.length > 0 && (
                    <div className="mt-4 grid gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 sm:grid-cols-4">
                      <div className="sm:col-span-2">
                        <label
                          htmlFor={`rumah-${group.rowId}`}
                          className="mb-1 block text-[11px] font-semibold text-slate-600"
                        >
                          Tautkan ke Rumah (Opsional)
                        </label>
                        <select
                          id={`rumah-${group.rowId}`}
                          value={draft.rumahId}
                          onChange={(event) =>
                            updatePlacement(group.rowId, {
                              rumahId: event.target.value,
                            })
                          }
                          className="block min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                        >
                          <option value="">
                            -- Tunda (masuk antrean Belum Tertaut) --
                          </option>
                          {rumahOptions.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.alamat}
                            </option>
                          ))}
                        </select>
                      </div>

                      {draft.rumahId && (
                        <>
                          <div>
                            <label
                              htmlFor={`domisili-${group.rowId}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600"
                            >
                              Domisili
                            </label>
                            <select
                              id={`domisili-${group.rowId}`}
                              value={draft.jenisDomisili}
                              onChange={(event) =>
                                updatePlacement(group.rowId, {
                                  jenisDomisili: event.target
                                    .value as JenisDomisili,
                                })
                              }
                              className="block min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            >
                              {Object.entries(JENIS_DOMISILI_LABELS).map(
                                ([val, lbl]) => (
                                  <option key={val} value={val}>
                                    {lbl}
                                  </option>
                                )
                              )}
                            </select>
                          </div>

                          <div>
                            <label
                              htmlFor={`mulai-${group.rowId}`}
                              className="mb-1 block text-[11px] font-semibold text-slate-600"
                            >
                              Mulai Tinggal
                            </label>
                            <input
                              id={`mulai-${group.rowId}`}
                              type="date"
                              value={draft.mulai}
                              onChange={(event) =>
                                updatePlacement(group.rowId, {
                                  mulai: event.target.value,
                                })
                              }
                              className="block min-h-10 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  )}
              </article>
            );
          })}
        </div>
      </section>

      {/* Panel Komit / Batalkan */}
      {isActionable && (
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Konfirmasi Komit Impor
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Komit berjalan dalam satu transaksi database. Jika terjadi
              kegagalan, seluruh perubahan dibatalkan otomatis (rollback).
            </p>
          </div>

          <form action={commitAction} className="space-y-4">
            <input
              type="hidden"
              name="placementsJson"
              value={JSON.stringify(activePlacements)}
            />

            {errorGroupCount > 0 && (
              <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
                <input
                  type="checkbox"
                  name="skipInvalidRows"
                  checked={skipInvalidRows}
                  onChange={(event) => setSkipInvalidRows(event.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-amber-400"
                />
                <span>
                  Abaikan <strong>{errorGroupCount} grup yang error</strong> dan
                  komit hanya <strong>{validGroupCount} grup valid</strong>.
                  (Atau perbaiki di Excel lalu unggah ulang.)
                </span>
              </label>
            )}

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={!canCommit || commitPending}
                className="min-h-11 rounded-lg bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {commitPending
                  ? "Mengkomit Data..."
                  : `Komit Impor (${validGroupCount} Grup Valid)`}
              </button>

              {!confirmCancel ? (
                <button
                  type="button"
                  onClick={() => setConfirmCancel(true)}
                  className="min-h-11 rounded-lg border border-red-300 bg-white px-4 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-50"
                >
                  Batalkan Impor
                </button>
              ) : null}
            </div>
          </form>

          {confirmCancel && (
            <form
              action={cancelAction}
              className="flex flex-wrap items-center gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5"
            >
              <span className="text-xs font-medium text-red-900">
                Yakin batalkan batch ini sebelum komit? Tidak ada data KK yang
                akan disimpan.
              </span>
              <button
                type="submit"
                disabled={cancelPending}
                className="min-h-10 rounded-lg bg-red-700 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-60"
              >
                {cancelPending ? "Membatalkan..." : "Ya, Batalkan Batch"}
              </button>
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="min-h-10 rounded-lg border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-slate-700"
              >
                Kembali
              </button>
            </form>
          )}
        </section>
      )}
    </div>
  );
}
