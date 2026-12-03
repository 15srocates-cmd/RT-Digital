"use client";

import type { JenisDomisili, StatusHuni } from "@prisma/client";
import Link from "next/link";
import { useActionState, useMemo, useState } from "react";
import { createRumahAction, type RumahFormState } from "@/app/actions/rumah";
import { StatusHuniBadge } from "@/components/rumah/status-huni-badge";
import { JENIS_DOMISILI_LABELS } from "@/lib/validation/rumah";

export interface UnlinkedKeluargaOption {
  id: string;
  namaKepalaKeluarga: string;
  noKKMasked: string;
  jumlahAnggota: number;
  rtAsal: string | null;
  rwAsal: string | null;
}

export interface RtOption {
  id: string;
  nama: string;
  alamat: string | null;
  rwNama?: string | null;
  wilayahSuffix?: string;
}

interface SelectedHunian {
  keluargaId: string;
  jenisDomisili: JenisDomisili;
  mulai: string;
  catatan: string;
}

const initialState: RumahFormState = {};

export function CreateRumahForm({
  rtOptions,
  unlinkedKeluarga,
  defaultDate,
  preselectedKeluargaId,
  canEditWilayah = false,
}: {
  rtOptions: RtOption[];
  unlinkedKeluarga: UnlinkedKeluargaOption[];
  defaultDate: string;
  preselectedKeluargaId?: string;
  canEditWilayah?: boolean;
}) {
  const [state, formAction, isPending] = useActionState(
    createRumahAction,
    initialState
  );

  const [selectedRtId, setSelectedRtId] = useState(rtOptions[0]?.id ?? "");
  const [jalanInput, setJalanInput] = useState("");
  const [nomorInput, setNomorInput] = useState("");

  const activeRt =
    rtOptions.find((rt) => rt.id === selectedRtId) ?? rtOptions[0];
  const wilayahSuffix =
    activeRt?.wilayahSuffix ?? activeRt?.alamat ?? activeRt?.nama ?? "";
  const alamatPreview = jalanInput.trim()
    ? `${jalanInput.trim()}${nomorInput.trim() ? ` No. ${nomorInput.trim()}` : ""}${wilayahSuffix ? `, ${wilayahSuffix}` : ""}`
    : "";

  const preselectedValid = preselectedKeluargaId
    ? unlinkedKeluarga.some((item) => item.id === preselectedKeluargaId)
    : false;

  const [modeAwal, setModeAwal] = useState<"KOSONG" | "DIHUNI">(
    preselectedValid ? "DIHUNI" : "KOSONG"
  );
  const [searchKK, setSearchKK] = useState("");
  const [selectedList, setSelectedList] = useState<SelectedHunian[]>(() =>
    preselectedValid && preselectedKeluargaId
      ? [
          {
            keluargaId: preselectedKeluargaId,
            jenisDomisili: "TETAP",
            mulai: defaultDate,
            catatan: "",
          },
        ]
      : []
  );

  const [pickerKeluargaId, setPickerKeluargaId] = useState("");
  const [pickerDomisili, setPickerDomisili] = useState<JenisDomisili>("TETAP");
  const [pickerMulai, setPickerMulai] = useState(defaultDate);

  const selectedIds = useMemo(
    () => new Set(selectedList.map((item) => item.keluargaId)),
    [selectedList]
  );

  const filteredOptions = useMemo(() => {
    const keyword = searchKK.trim().toLowerCase();
    return unlinkedKeluarga.filter((item) => {
      if (selectedIds.has(item.id)) {
        return false;
      }
      if (!keyword) {
        return true;
      }
      return (
        item.namaKepalaKeluarga.toLowerCase().includes(keyword) ||
        item.noKKMasked.toLowerCase().includes(keyword)
      );
    });
  }, [unlinkedKeluarga, selectedIds, searchKK]);

  const keluargaById = useMemo(
    () => new Map(unlinkedKeluarga.map((item) => [item.id, item])),
    [unlinkedKeluarga]
  );

  const previewStatus: StatusHuni = useMemo(() => {
    if (modeAwal === "KOSONG" || selectedList.length === 0) {
      return "KOSONG";
    }
    const hasTetap = selectedList.some((item) => item.jenisDomisili === "TETAP");
    const hasSementara = selectedList.some(
      (item) => item.jenisDomisili === "SEMENTARA"
    );
    if (hasTetap && hasSementara) {
      return "CAMPURAN";
    }
    return hasTetap ? "TETAP" : "SEMENTARA";
  }, [modeAwal, selectedList]);

  function handleAddKK() {
    if (!pickerKeluargaId) {
      return;
    }
    setSelectedList((prev) => [
      ...prev,
      {
        keluargaId: pickerKeluargaId,
        jenisDomisili: pickerDomisili,
        mulai: pickerMulai || defaultDate,
        catatan: "",
      },
    ]);
    setPickerKeluargaId("");
  }

  function handleRemoveKK(keluargaId: string) {
    setSelectedList((prev) =>
      prev.filter((item) => item.keluargaId !== keluargaId)
    );
  }

  const hunianJson =
    modeAwal === "DIHUNI" ? JSON.stringify(selectedList) : "[]";

  return (
    <form action={formAction} className="space-y-6">
      <input type="hidden" name="hunianAwalJson" value={hunianJson} />

      {state.error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {state.error}
        </div>
      )}

      {/* Langkah 1: Data Rumah */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Langkah 1
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-900">
            Data Identitas Rumah
          </h2>
        </div>

        {rtOptions.length > 1 ? (
          <div className="space-y-1.5">
            <label
              htmlFor="rumah-rt"
              className="block text-sm font-medium text-slate-700"
            >
              Unit RT
            </label>
            <select
              id="rumah-rt"
              name="orgUnitId"
              value={selectedRtId}
              onChange={(event) => setSelectedRtId(event.target.value)}
              disabled={isPending}
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 focus:border-emerald-600 focus:outline-none"
            >
              {rtOptions.map((rt) => (
                <option key={rt.id} value={rt.id}>
                  {rt.nama}
                  {rt.rwNama ? ` / ${rt.rwNama}` : ""}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <input type="hidden" name="orgUnitId" value={rtOptions[0]?.id ?? ""} />
        )}

        {/* Info Wilayah RT/RW Otomatis */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs text-emerald-950">
          <div>
            <p className="font-semibold uppercase tracking-wide text-emerald-800">
              Wilayah RT/RW Otomatis
            </p>
            <p className="mt-0.5 text-sm font-medium text-slate-900">
              {wilayahSuffix || "Belum diatur"}
            </p>
          </div>
          {canEditWilayah && (
            <Link
              href="/pengaturan"
              className="inline-flex min-h-9 items-center rounded-lg border border-emerald-300 bg-white px-3 py-1 font-semibold text-emerald-800 hover:bg-emerald-50"
            >
              Atur Wilayah
            </Link>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-1.5 sm:col-span-2">
            <label
              htmlFor="rumah-jalan"
              className="block text-sm font-medium text-slate-700"
            >
              Nama Jalan / Gang <span className="text-red-600">*</span>
            </label>
            <input
              id="rumah-jalan"
              name="jalan"
              type="text"
              required
              value={jalanInput}
              onChange={(event) => setJalanInput(event.target.value)}
              disabled={isPending}
              placeholder="Diisi nama Jalan atau Gang (contoh: Jl. Lavender atau Gang Melati)"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
            <p className="text-xs text-slate-500">
              Diisi oleh nama Jalan atau Gang. RT/RW akan ditambahkan otomatis
              dari pengaturan wilayah.
            </p>
            {state.fieldErrors?.jalan && (
              <p className="text-sm text-red-600">{state.fieldErrors.jalan}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rumah-nomor"
              className="block text-sm font-medium text-slate-700"
            >
              Nomor Rumah (opsional)
            </label>
            <input
              id="rumah-nomor"
              name="nomor"
              type="text"
              value={nomorInput}
              onChange={(event) => setNomorInput(event.target.value)}
              disabled={isPending}
              placeholder="Contoh: 12"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        {alamatPreview && (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">
            Alamat otomatis:{" "}
            <strong className="text-slate-900">{alamatPreview}</strong>
          </p>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="rumah-pemilik"
              className="block text-sm font-medium text-slate-700"
            >
              Nama Pemilik Rumah (opsional)
            </label>
            <input
              id="rumah-pemilik"
              name="pemilikNama"
              type="text"
              disabled={isPending}
              placeholder="Boleh warga RT atau pemilik luar RT"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="rumah-kontak"
              className="block text-sm font-medium text-slate-700"
            >
              Kontak Pemilik (opsional)
            </label>
            <input
              id="rumah-kontak"
              name="pemilikKontak"
              type="tel"
              disabled={isPending}
              placeholder="Nomor HP pemilik"
              className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="rumah-catatan"
            className="block text-sm font-medium text-slate-700"
          >
            Patokan / Catatan (opsional)
          </label>
          <textarea
            id="rumah-catatan"
            name="catatan"
            rows={2}
            disabled={isPending}
            placeholder="Misalnya: sebelah mushola atau kontrakan pintu 1 (membantu membedakan rumah tanpa nomor)"
            className="block w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
          />
        </div>
      </section>

      {/* Langkah 2: Penghuni Awal */}
      <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Langkah 2
          </p>
          <h2 className="mt-0.5 text-base font-bold text-slate-900">
            Penghuni Awal (Opsional)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Status hunian rumah dihitung otomatis dari KK yang ditautkan. Anda
            bisa menyimpan rumah kosong dulu atau menautkan satu/lebih KK.
          </p>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setModeAwal("KOSONG")}
            className={`min-h-11 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
              modeAwal === "KOSONG"
                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Simpan sebagai Rumah Kosong
          </button>
          <button
            type="button"
            onClick={() => setModeAwal("DIHUNI")}
            className={`min-h-11 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
              modeAwal === "DIHUNI"
                ? "border-emerald-600 bg-emerald-50 text-emerald-900"
                : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            Tautkan KK Penghuni Sekarang
          </button>
        </div>

        {modeAwal === "DIHUNI" && (
          <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
            {unlinkedKeluarga.length === 0 ? (
              <div className="space-y-2 text-sm text-slate-700">
                <p>Belum ada KK yang belum tertaut di RT ini.</p>
                <Link
                  href="/kk/baru"
                  className="inline-flex min-h-11 items-center rounded-lg border border-emerald-300 bg-white px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-50"
                >
                  + Tambah KK Baru
                </Link>
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label
                    htmlFor="cari-kk-awal"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Cari KK Belum Tertaut (nama kepala / nomor KK)
                  </label>
                  <input
                    id="cari-kk-awal"
                    type="text"
                    value={searchKK}
                    onChange={(event) => setSearchKK(event.target.value)}
                    placeholder="Ketik nama kepala keluarga..."
                    className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="space-y-1 sm:col-span-3">
                    <label
                      htmlFor="pilih-kk-awal"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Pilih KK
                    </label>
                    <select
                      id="pilih-kk-awal"
                      value={pickerKeluargaId}
                      onChange={(event) =>
                        setPickerKeluargaId(event.target.value)
                      }
                      className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      <option value="">-- Pilih KK --</option>
                      {filteredOptions.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.namaKepalaKeluarga} ({item.noKKMasked} •{" "}
                          {item.jumlahAnggota} jiwa
                          {item.rtAsal || item.rwAsal
                            ? ` • Asal RT ${item.rtAsal ?? "-"}/RW ${item.rwAsal ?? "-"}`
                            : ""}
                          )
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="domisili-awal"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Jenis Domisili
                    </label>
                    <select
                      id="domisili-awal"
                      value={pickerDomisili}
                      onChange={(event) =>
                        setPickerDomisili(event.target.value as JenisDomisili)
                      }
                      className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    >
                      {Object.entries(JENIS_DOMISILI_LABELS).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        )
                      )}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label
                      htmlFor="mulai-awal"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Tanggal Mulai Tinggal
                    </label>
                    <input
                      id="mulai-awal"
                      type="date"
                      value={pickerMulai}
                      onChange={(event) => setPickerMulai(event.target.value)}
                      className="block min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none"
                    />
                  </div>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleAddKK}
                      disabled={!pickerKeluargaId}
                      className="min-h-11 w-full rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      + Tambah ke Daftar
                    </button>
                  </div>
                </div>

                {selectedList.length > 0 && (
                  <div className="space-y-2 pt-2">
                    <p className="text-xs font-semibold text-slate-700">
                      KK yang akan ditautkan ({selectedList.length}):
                    </p>
                    <ul className="space-y-2">
                      {selectedList.map((item) => {
                        const info = keluargaById.get(item.keluargaId);
                        return (
                          <li
                            key={item.keluargaId}
                            className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-sm"
                          >
                            <div>
                              <p className="font-semibold text-slate-900">
                                {info?.namaKepalaKeluarga ?? "KK Terpilih"}
                              </p>
                              <p className="text-xs text-slate-600">
                                {JENIS_DOMISILI_LABELS[item.jenisDomisili]} •
                                Mulai {item.mulai}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveKK(item.keluargaId)}
                              className="min-h-9 rounded-md border border-red-200 px-3 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                            >
                              Hapus
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* Langkah 3: Ringkasan & Simpan */}
      <section className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-emerald-700">
            Langkah 3 • Ringkasan
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-slate-700">
              Estimasi status rumah:
            </span>
            <StatusHuniBadge status={previewStatus} />
          </div>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href="/rumah"
            className="inline-flex min-h-11 items-center justify-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </Link>
          <button
            type="submit"
            disabled={isPending}
            className="inline-flex min-h-11 items-center justify-center rounded-lg bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isPending ? "Menyimpan..." : "Simpan Rumah"}
          </button>
        </div>
      </section>
    </form>
  );
}
